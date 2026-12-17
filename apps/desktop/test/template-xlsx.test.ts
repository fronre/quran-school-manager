import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readTable } from '@mishkat/files';
import { suggestMapping, analyzeImport, suggestGuardianMapping, guardianMappingProblems } from '@mishkat/domain';
import { openDb, migrate, runSetup, generateRecoveryKey, importStudents, commitGuardianImport, listGuardians, listStudents } from '@mishkat/db';

/** The Excel template given to associations (docs/samples/قالب-ملف-الطلاب.xlsx) must import cleanly, students then guardians, with no manual column fixing. */
const FILE = join(__dirname, '../../../docs/samples/قالب-ملف-الطلاب.xlsx');

describe('the Excel template handed to associations', () => {
  it('has the data sheet first, an example sheet and an instructions sheet; the empty data sheet reads as empty', async () => {
    const r = await readTable(readFileSync(FILE), FILE, 0); expect(r).toEqual({ ok: false, error: 'empty' });
    const ex = await readTable(readFileSync(FILE), FILE, 1); if (!ex.ok) throw new Error(ex.error);
    expect(ex.table.sheetNames).toEqual(['الطلاب', 'مثال (لا يُستورد)', 'طريقة الملء']);
  });
  it('every column is recognised automatically and the example rows import with no issue, guardians included (siblings share one guardian)', async () => {
    const r = await readTable(readFileSync(FILE), FILE, 1); if (!r.ok) throw new Error(r.error); const t = r.table;
    const m = suggestMapping(t.headers); expect(Object.keys(m).sort()).toEqual(['birthDate', 'branch', 'fullName', 'joinedOn', 'phone', 'status', 'studentNo']);
    const gm = suggestGuardianMapping(t.headers); expect(guardianMappingProblems(gm)).toEqual([]); expect(t.headers[gm.guardianName!]).toBe('اسم الولي'); expect(t.headers[gm.phone!]).toBe('هاتف الولي');
    const db = openDb(':memory:'); migrate(db);
    const { tenantId } = runSetup(db, { admin: { givenName: 'م', familyName: 'ب', username: 'user1', password: 'a-long-test-password' }, association: { name: 'ج' }, branches: [{ name: 'فرع الرجال' }, { name: 'فرع النساء' }], year: { name: '2026-2027', startDate: '2026-09-01', endDate: '2027-06-30' } }, generateRecoveryKey().key, { argon2: { memoryKiB: 8, passes: 1, parallelism: 1 } });
    const c = { db, tenantId, actorId: 'u1', assignments: [{ role: 'director' as const, branchId: null }], now: () => '2026-12-17T09:00:00.000Z' };
    const branches = db.prepare('SELECT id, name FROM branch').all() as { id: string; name: string }[];
    const rep = analyzeImport(t.rows, t.headerRow + 1, { mapping: m, nameOrder: 'given-first', defaultBranchId: null, branches, defaultStatus: 'active', today: '2026-12-17' }, { numbers: new Set(), people: [], nextNo: 1 });
    expect(rep).toMatchObject({ total: 5, ok: 5, withIssues: 0 });
    expect(importStudents(c, rep.rows.map((x) => x.input!), { fileName: 'template', fileSha256: 'x'.repeat(64), rowsInFile: 5 })).toMatchObject({ ok: true });
    expect(commitGuardianImport(c, t.rows, t.headerRow + 1, gm, true)).toMatchObject({ ok: true });
    const byName = Object.fromEntries(listStudents(c, { limit: 20 }).rows.map((s) => [`${s.givenName} ${s.familyName}`, (listGuardians(c, s.id) ?? []).map((g) => g.name)]));
    expect(byName).toEqual({ 'محمد بن علي': ['علي بن علي'], 'يوسف بن علي': ['علي بن علي'], 'فاطمة قاسمي': ['سعاد قاسمي'], 'مريم زيداني': ['عبد الحميد زيداني'], 'عمر الطاهر': [] });
    expect(db.prepare('SELECT count(*) n FROM guardian').get()).toEqual({ n: 3 }); // the two brothers share one guardian record
  });
});
