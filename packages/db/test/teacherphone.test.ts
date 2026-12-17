import { describe, it, expect, beforeEach } from 'vitest';
import type { Assignment } from '@mishkat/domain';
import {
  openDb, migrate, verifyAuditLog, runSetup, generateRecoveryKey, createStudent, createGroup, enrollStudent, createStaff, assignTeacher, getSheet, saveSheet, studentProgress,
  teacherGroups, teacherSheet, submitFromPhone, teacherSubmissions, listSubmissions, pendingSubmissionCount, getSubmission, confirmSubmission, rejectSubmission, type Ctx,
} from '../src';

const FAST = { memoryKiB: 8, passes: 1, parallelism: 1 };
const ok = <R extends { ok: boolean }>(r: R): Extract<R, { ok: true }> => { if (!r.ok) throw new Error('expected ok: ' + JSON.stringify(r)); return r as Extract<R, { ok: true }>; };
const T = { startTime: '16:00', endTime: '17:00' };
const DAY = '2026-11-20';

function world() {
  const db = openDb(':memory:'); migrate(db);
  const { tenantId } = runSetup(db, { admin: { givenName: 'مستخدم', familyName: 'البرنامج', username: 'user1', password: 'a-long-test-password' }, association: { name: 'جمعية' },
    branches: [{ name: 'فرع الرجال' }, { name: 'فرع النساء' }], year: { name: '2026-2027', startDate: '2026-09-01', endDate: '2027-06-30' } }, generateRecoveryKey().key, { argon2: FAST });
  const [men, women] = (db.prepare('SELECT id FROM branch ORDER BY position').all() as { id: string }[]).map((b) => b.id) as [string, string];
  let day = '2026-10-01';
  const now = () => day + 'T09:00:00.000Z';
  const ctx = (a: Assignment[]): Ctx => ({ db, tenantId, actorId: 'admin1', assignments: a, now });
  const director = ctx([{ role: 'director', branchId: null }]);
  const stu = (b: string, n: number) => ok(createStudent(director, { givenName: 'طالب' + n, familyName: 'اختبار', birthDate: null, phone: null, branchId: b, status: 'active', joinedOn: '2026-09-05', studentNo: 'S' + n })).id;
  const teacher = (b: string, n: string) => ok(createStaff(director, { givenName: n, familyName: 'المعلم', birthDate: null, phone: null, branchId: b, position: 'teacher', kind: 'volunteer' })).id;
  const g1 = ok(createGroup(director, { branchId: men, name: 'فوج أ', level: null, capacity: 10 })).id;
  const g2 = ok(createGroup(director, { branchId: men, name: 'فوج ب', level: null, capacity: 10 })).id;
  const gw = ok(createGroup(director, { branchId: women, name: 'فوج النساء', level: null, capacity: 10 })).id;
  const t1 = teacher(men, 'أحمد'), t2 = teacher(men, 'يوسف'), tw = teacher(women, 'فاطمة');
  ok(assignTeacher(director, g1, t1)); ok(assignTeacher(director, g2, t2)); ok(assignTeacher(director, gw, tw));
  const a = stu(men, 1), b = stu(men, 2), c = stu(men, 3), w1 = stu(women, 4);
  for (const s of [a, b, c]) ok(enrollStudent(director, g1, s)); ok(enrollStudent(director, gw, w1));
  const device = (staffId: string) => { const id = crypto.randomUUID(); db.prepare('INSERT INTO phone_device(id,tenant_id,name,token_hash,branch_ids,created_at,staff_member_id) VALUES (?,?,?,?,?,?,?)').run(id, tenantId, 'هاتف', 'x'.repeat(64 - id.length) + id, '[]', now(), staffId); return { id, staffId }; };
  day = DAY;
  return { db, tenantId, men, women, g1, g2, gw, t1, t2, tw, a, b, c, w1, director, supMen: ctx([{ role: 'branch_supervisor', branchId: men }]), supWomen: ctx([{ role: 'branch_supervisor', branchId: women }]),
    regMen: ctx([{ role: 'registrar', branchId: men }]), device, now, setDay: (d: string) => { day = d; } };
}
const att = (w: ReturnType<typeof world>) => [{ studentId: w.a, status: 'present' as const }, { studentId: w.b, status: 'absent' as const }, { studentId: w.c, status: 'present' as const, note: 'خرج مبكراً على الساعة 17:30' }];
const memo = (w: ReturnType<typeof world>) => [{ studentId: w.a, type: 'new' as const, start: { surah: 67, ayah: 1 }, end: { surah: 67, ayah: 10 }, evalRank: 4, comment: null }];

describe('teacher phone: what the teacher sees and sends', () => {
  let w: ReturnType<typeof world>; beforeEach(() => { w = world(); });
  it('a teacher sees only their own groups and their class list', () => {
    expect(teacherGroups(w.db, w.tenantId, w.t1).map((g) => g.name)).toEqual(['فوج أ']);
    expect(teacherGroups(w.db, w.tenantId, w.tw).map((g) => g.name)).toEqual(['فوج النساء']);
    const d = w.device(w.t1);
    expect(teacherSheet(w.db, w.tenantId, d, w.g1, DAY, w.now)!.rows.map((r) => r.studentNo)).toEqual(['S1', 'S2', 'S3']);
    expect(teacherSheet(w.db, w.tenantId, d, w.g2, DAY, w.now)).toBeNull(); // another teacher's group
    expect(teacherSheet(w.db, w.tenantId, d, w.gw, DAY, w.now)).toBeNull(); // another branch
  });
  it('a submission is stored as pending and counts nowhere until confirmed', () => {
    const d = w.device(w.t1);
    const r = ok(submitFromPhone(w.db, w.tenantId, d, { groupId: w.g1, date: DAY, ...T, attendance: att(w), memo: memo(w) }, w.now));
    expect(r.replaced).toBe(0);
    expect(getSheet(w.supMen, w.g1, DAY)!.rows.every((x) => x.recordId === null)).toBe(true); // no attendance yet
    expect(studentProgress(w.supMen, w.a)!.summary.memorizedAyat).toBe(0); // no memorization yet
    expect(teacherSheet(w.db, w.tenantId, d, w.g1, DAY, w.now)!.pending).toMatchObject({ id: r.id });
    expect(pendingSubmissionCount(w.supMen)).toBe(1); expect(teacherSubmissions(w.db, w.tenantId, w.t1)).toMatchObject([{ status: 'pending', groupName: 'فوج أ' }]);
  });
  it('a newer submission for the same group and day replaces the pending one', () => {
    const d = w.device(w.t1);
    ok(submitFromPhone(w.db, w.tenantId, d, { groupId: w.g1, date: DAY, ...T, attendance: att(w), memo: [] }, w.now));
    expect(ok(submitFromPhone(w.db, w.tenantId, d, { groupId: w.g1, date: DAY, ...T, attendance: att(w), memo: memo(w) }, w.now)).replaced).toBe(1);
    expect(listSubmissions(w.supMen)).toHaveLength(1); expect(listSubmissions(w.supMen)[0]).toMatchObject({ memo: 1, attendance: 3, absent: 1, teacher: 'أحمد المعلم' });
  });
  it('refuses what the teacher may not send', () => {
    const d = w.device(w.t1); const base = { date: DAY, ...T, memo: [] };
    expect(submitFromPhone(w.db, w.tenantId, d, { ...base, groupId: w.g2, attendance: att(w) }, w.now)).toEqual({ ok: false, error: 'not_found' });
    expect(submitFromPhone(w.db, w.tenantId, d, { ...base, groupId: w.g1, attendance: [{ studentId: w.w1, status: 'present' }] }, w.now)).toEqual({ ok: false, error: 'not_enrolled' });
    expect(submitFromPhone(w.db, w.tenantId, d, { ...base, groupId: w.g1, date: '2026-11-21', attendance: att(w) }, w.now)).toEqual({ ok: false, error: 'future_date' });
    expect(submitFromPhone(w.db, w.tenantId, d, { ...base, groupId: w.g1, attendance: [] }, w.now)).toEqual({ ok: false, error: 'empty' });
    expect(submitFromPhone(w.db, w.tenantId, d, { ...base, groupId: w.g1, attendance: [], memo: [{ studentId: w.a, type: 'new', start: { surah: 67, ayah: 1 }, end: { surah: 67, ayah: 40 }, evalRank: 4 }] }, w.now)).toEqual({ ok: false, error: 'invalid_range' });
    expect(submitFromPhone(w.db, w.tenantId, d, { ...base, groupId: w.g1, attendance: [], memo: [{ studentId: w.a, type: 'new', start: { surah: 67, ayah: 1 }, end: { surah: 67, ayah: 5 }, evalRank: null }] }, w.now)).toEqual({ ok: false, error: 'eval_required' });
    expect(w.db.prepare('SELECT count(*) n FROM phone_submission').get()).toEqual({ n: 0 });
  });
});

describe('teacher phone: the administrator confirms or rejects', () => {
  let w: ReturnType<typeof world>; let id: string;
  beforeEach(() => { w = world(); id = ok(submitFromPhone(w.db, w.tenantId, w.device(w.t1), { groupId: w.g1, date: DAY, ...T, attendance: att(w), memo: memo(w) }, w.now)).id; });
  it('confirming (with an edit) writes the real records under the administrator, once', () => {
    const s = getSubmission(w.supMen, id)!; expect(s.teacher).toBe('أحمد المعلم'); expect(s.attendance.map((x) => x.name)).toEqual(['طالب1 اختبار', 'طالب2 اختبار', 'طالب3 اختبار']); expect(s.memo[0]).toMatchObject({ rangeText: expect.stringContaining('1') });
    const edited = s.attendance.map((x) => (x.studentId === w.b ? { ...x, status: 'late' as const, lateMinutes: 10 } : x));
    expect(ok(confirmSubmission(w.supMen, id, { attendance: edited, memo: s.memo, ...T, expectedVersion: s.version })).saved).toEqual({ attendance: 3, memo: 1 });
    const sheet = getSheet(w.supMen, w.g1, DAY)!; expect(sheet.rows.map((r) => [r.status, r.lateMinutes])).toEqual([['present', null], ['late', 10], ['present', null]]);
    expect(sheet.rows[2]!.note).toBe('خرج مبكراً على الساعة 17:30');
    expect(studentProgress(w.supMen, w.a)!.summary.memorizedAyat).toBe(10);
    expect(w.db.prepare("SELECT DISTINCT created_by FROM attendance_record").all()).toEqual([{ created_by: 'admin1' }]);
    expect(confirmSubmission(w.supMen, id, { attendance: edited, memo: s.memo, ...T, expectedVersion: s.version })).toMatchObject({ ok: false });
    expect(pendingSubmissionCount(w.supMen)).toBe(0); expect(listSubmissions(w.supMen, { status: 'decided' })).toMatchObject([{ status: 'confirmed' }]);
    expect(verifyAuditLog(w.db)).toEqual({ ok: true });
  });
  it('is all or nothing: if any line fails, nothing is written and it stays pending', () => {
    ok(saveSheet(w.supMen, w.g1, DAY, T, [{ studentId: w.c, status: 'present' }])); // the office already recorded one student by hand
    const s = getSubmission(w.supMen, id)!; expect(s.attendance.find((x) => x.studentId === w.c)!.alreadyRecorded).toBe(true);
    expect(confirmSubmission(w.supMen, id, { attendance: s.attendance, memo: s.memo, ...T, expectedVersion: s.version })).toEqual({ ok: false, error: 'already_recorded', detail: undefined });
    expect(studentProgress(w.supMen, w.a)!.summary.memorizedAyat).toBe(0); expect(pendingSubmissionCount(w.supMen)).toBe(1);
    ok(confirmSubmission(w.supMen, id, { attendance: s.attendance.filter((x) => !x.alreadyRecorded), memo: s.memo, ...T, expectedVersion: s.version })); // drop the line, then it works
  });
  it('rejecting needs a reason that the teacher then sees; branch scope and permissions hold', () => {
    expect(rejectSubmission(w.supMen, id, '  ')).toEqual({ ok: false, error: 'reason_required' });
    expect(getSubmission(w.supWomen, id)).toBeNull(); expect(rejectSubmission(w.supWomen, id, 'x')).toEqual({ ok: false, error: 'not_found' });
    expect(listSubmissions(w.supWomen)).toEqual([]);
    ok(rejectSubmission(w.supMen, id, 'التاريخ خاطئ'));
    expect(teacherSubmissions(w.db, w.tenantId, w.t1)).toMatchObject([{ status: 'rejected', note: 'التاريخ خاطئ' }]);
    expect(getSheet(w.supMen, w.g1, DAY)!.rows.every((x) => x.recordId === null)).toBe(true);
    expect(() => w.db.prepare("UPDATE phone_submission SET status='pending', decided_at=NULL WHERE id=?").run(id)).toThrow(/already decided/);
  });
  it('the registrar can confirm attendance but not memorization', () => {
    const s = getSubmission(w.regMen, id)!;
    expect(confirmSubmission(w.regMen, id, { attendance: s.attendance, memo: s.memo, ...T, expectedVersion: s.version })).toEqual({ ok: false, error: 'forbidden' });
    ok(confirmSubmission(w.regMen, id, { attendance: s.attendance, memo: [], ...T, expectedVersion: s.version }));
  });
});
