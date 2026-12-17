import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Assignment } from '@mishkat/domain';
import { openDb, migrate, runSetup, generateRecoveryKey, createStudent, createGroup, enrollStudent, saveSheet, getSheet, recordMemorization, localDay, type Ctx } from '../src';

/** "Today" is the day on the association's computer, not the UTC day (found in a real trial on 2026-12-18 at 00:32 in Algeria, UTC+1:
 *  attendance for the 18th was refused as "a day that has not come yet" because the UTC date was still the 17th). */
const FAST = { memoryKiB: 8, passes: 1, parallelism: 1 };
const ok = <R extends { ok: boolean }>(r: R): Extract<R, { ok: true }> => { if (!r.ok) throw new Error('expected ok: ' + JSON.stringify(r)); return r as Extract<R, { ok: true }>; };
let tz: string | undefined;
beforeAll(() => { tz = process.env.TZ; process.env.TZ = 'Africa/Algiers'; }); // UTC+1, no daylight saving
afterAll(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; });

describe('the local day', () => {
  it('is the calendar day on this computer, not the UTC day', () => {
    expect(localDay('2026-12-17T23:30:00.000Z')).toBe('2026-12-18'); // 00:30 in Algeria
    expect(localDay('2026-12-17T22:59:00.000Z')).toBe('2026-12-17'); // 23:59 in Algeria
    expect(localDay('2026-12-18T09:00:00.000Z')).toBe('2026-12-18');
  });
  it('between midnight and 1 a.m. in Algeria, today\'s attendance, enrollment and memorization are accepted, and tomorrow is still refused', () => {
    const db = openDb(':memory:'); migrate(db);
    const { tenantId } = runSetup(db, { admin: { givenName: 'م', familyName: 'ب', username: 'user1', password: 'a-long-test-password' }, association: { name: 'ج' }, branches: [{ name: 'فرع الرجال' }], year: { name: '2026-2027', startDate: '2026-09-01', endDate: '2027-06-30' } }, generateRecoveryKey().key, { argon2: FAST });
    const branch = (db.prepare('SELECT id FROM branch').get() as { id: string }).id;
    let now = '2026-10-01T09:00:00.000Z';
    const c: Ctx = { db, tenantId, actorId: 'u1', assignments: [{ role: 'director', branchId: null }] as Assignment[], now: () => now };
    const s = ok(createStudent(c, { givenName: 'أحمد', familyName: 'اختبار', birthDate: null, phone: null, branchId: branch, status: 'active', joinedOn: null, studentNo: '1' })).id;
    const g = ok(createGroup(c, { branchId: branch, name: 'فوج', level: null, capacity: 10 })).id; ok(enrollStudent(c, g, s));
    now = '2026-12-17T23:30:00.000Z'; // 00:30 on the 18th in Algeria
    expect(saveSheet(c, g, '2026-12-19', { startTime: '16:00', endTime: '17:00' }, [{ studentId: s, status: 'present' }])).toEqual({ ok: false, error: 'future_date' });
    ok(saveSheet(c, g, '2026-12-18', { startTime: '16:00', endTime: '17:00' }, [{ studentId: s, status: 'present' }]));
    expect(getSheet(c, g, '2026-12-18')!.rows[0]!.status).toBe('present');
    ok(recordMemorization(c, { studentId: s, date: '2026-12-18', type: 'new', range: { start: { surah: 1, ayah: 1 }, end: { surah: 1, ayah: 7 } }, evalRank: 4 }));
    const s2 = ok(createStudent(c, { givenName: 'يوسف', familyName: 'اختبار', birthDate: null, phone: null, branchId: branch, status: 'active', joinedOn: null, studentNo: '2' })).id; ok(enrollStudent(c, g, s2));
    expect(db.prepare('SELECT start_date d FROM enrollment WHERE student_id = ?').get(s2)).toEqual({ d: '2026-12-18' }); // enrolled "today" means the local day
  });
});
