import { authorize, rangeText, validateRange, MEMO_TYPES, type Assignment, type MemoType } from '@mishkat/domain';
import { appendAudit, newId, nowIso, localDay, type Db } from './index';
import { getSheet, saveSheet, ATT_STATUSES, type AttStatus, type EntryInput } from './attendance';
import { recordMemorization } from './memorization';
import { getMemoSettings } from './appsettings';
import type { Ctx } from './students';

/** Teacher phone version (OD-060). A phone linked to one teacher sends a day's attendance and memorization for one of that teacher's groups;
 *  it is stored as a SUBMISSION that counts nowhere until an administrator confirms it. Confirming writes the real records (same rules as the
 *  desktop screens) under the administrator's name, in one transaction: all or nothing. A newer submission for the same teacher, group and day
 *  replaces a pending older one. A decision is final. */
export interface PhoneMemoEntry { studentId: string; type: MemoType; start: { surah: number; ayah: number }; end: { surah: number; ayah: number }; evalRank: number | null; comment?: string | null }
export interface SubmissionPayload { attendance: EntryInput[]; memo: PhoneMemoEntry[] }
export interface SubmissionInput extends SubmissionPayload { groupId: string; date: string; startTime: string; endTime: string }
export type SubmitFail = 'not_found' | 'invalid' | 'future_date' | 'outside_year' | 'group_closed' | 'not_enrolled' | 'empty' | 'invalid_range' | 'invalid_eval' | 'eval_required';
export type DecideFail = 'not_found' | 'forbidden' | 'already_decided' | 'reason_required' | 'conflict' | string;
export interface TeacherDevice { id: string; staffId: string }

const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const asCtx = (db: Db, tenantId: string, actorId: string, branchId: string, now?: () => string): Ctx => ({ db, tenantId, actorId, assignments: [{ role: 'branch_supervisor', branchId }], now });

interface GroupInfo { id: string; name: string; branchId: string; status: string; yearStart: string; yearEnd: string }
function teacherGroup(db: Db, tenantId: string, staffId: string, groupId: string): GroupInfo | null {
  return (db.prepare(`SELECT g.id, g.name, g.branch_id AS branchId, g.status, y.start_date AS yearStart, y.end_date AS yearEnd FROM study_group g
    JOIN academic_year y ON y.id = g.academic_year_id AND y.status = 'active'
    JOIN group_teacher gt ON gt.group_id = g.id AND gt.deleted_at IS NULL AND gt.staff_member_id = ?
    WHERE g.id = ? AND g.tenant_id = ? AND g.deleted_at IS NULL`).get(staffId, groupId, tenantId) as GroupInfo | undefined) ?? null;
}

/** The groups a teacher leads in the active year (what the phone shows). */
export function teacherGroups(db: Db, tenantId: string, staffId: string): { id: string; name: string; branchName: string; members: number; status: string }[] {
  return db.prepare(`SELECT g.id, g.name, b.name AS branchName, g.status,
      (SELECT count(*) FROM enrollment e WHERE e.group_id = g.id AND e.deleted_at IS NULL AND e.end_date IS NULL) AS members
    FROM study_group g JOIN academic_year y ON y.id = g.academic_year_id AND y.status = 'active' JOIN branch b ON b.id = g.branch_id
    JOIN group_teacher gt ON gt.group_id = g.id AND gt.deleted_at IS NULL AND gt.staff_member_id = ?
    WHERE g.tenant_id = ? AND g.deleted_at IS NULL ORDER BY g.status, g.name`).all(staffId, tenantId) as { id: string; name: string; branchName: string; members: number; status: string }[];
}

/** The class list for one of the teacher's groups on a day, with what is already confirmed and the teacher's own pending submission, if any. */
export function teacherSheet(db: Db, tenantId: string, dev: TeacherDevice, groupId: string, date: string, now?: () => string) {
  const g = teacherGroup(db, tenantId, dev.staffId, groupId); if (!g || !isDate(date)) return null;
  const s = getSheet(asCtx(db, tenantId, 'phone:' + dev.id, g.branchId, now), groupId, date); if (!s) return null;
  const pending = db.prepare("SELECT id, created_at AS sentAt FROM phone_submission WHERE staff_member_id = ? AND group_id = ? AND session_date = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1").get(dev.staffId, groupId, date) as { id: string; sentAt: string } | undefined;
  return { group: { id: g.id, name: g.name, status: g.status }, date, session: s.session && { startTime: s.session.startTime, endTime: s.session.endTime, status: s.session.status, cancelReason: s.session.cancelReason },
    rows: s.rows.map((r) => ({ studentId: r.studentId, studentNo: r.studentNo, name: r.name, confirmed: r.recordId !== null, status: r.status })), pending: pending ?? null };
}

function checkPayload(db: Db, tenantId: string, g: GroupInfo, date: string, p: SubmissionPayload, now?: () => string): SubmitFail | null {
  if (!Array.isArray(p.attendance) || !Array.isArray(p.memo) || p.attendance.length > 1000 || p.memo.length > 1000) return 'invalid';
  if (p.attendance.length === 0 && p.memo.length === 0) return 'empty';
  const ids = new Set((db.prepare(`SELECT e.student_id AS s FROM enrollment e JOIN student st ON st.id = e.student_id WHERE e.group_id = ? AND e.deleted_at IS NULL AND e.start_date <= ? AND ifnull(e.end_date,'9999-12-31') >= ? AND st.status = 'active' AND st.archived_at IS NULL`).all(g.id, date, date) as { s: string }[]).map((r) => r.s));
  const seen = new Set<string>();
  for (const a of p.attendance) {
    if (!a || typeof a.studentId !== 'string' || !(ATT_STATUSES as readonly string[]).includes(a.status) || seen.has(a.studentId)) return 'invalid'; seen.add(a.studentId);
    if (a.lateMinutes !== undefined && a.lateMinutes !== null && !(Number.isInteger(a.lateMinutes) && a.lateMinutes >= 0 && a.lateMinutes <= 600)) return 'invalid';
    if (a.note !== undefined && a.note !== null && (typeof a.note !== 'string' || [...a.note].length > 300)) return 'invalid';
    if (!ids.has(a.studentId)) return 'not_enrolled';
  }
  const scale = getMemoSettings(asCtx(db, tenantId, 'phone', g.branchId, now));
  for (const m of p.memo) {
    if (!m || typeof m.studentId !== 'string' || !(MEMO_TYPES as readonly string[]).includes(m.type) || !m.start || !m.end) return 'invalid';
    if (!ids.has(m.studentId)) return 'not_enrolled';
    if (validateRange({ start: { surah: Number(m.start.surah), ayah: Number(m.start.ayah) }, end: { surah: Number(m.end.surah), ayah: Number(m.end.ayah) } })) return 'invalid_range';
    if (m.evalRank !== null && m.evalRank !== undefined) { if (!scale.labels[Number(m.evalRank)]) return 'invalid_eval'; } else if (m.type === 'new') return 'eval_required';
    if (m.comment !== undefined && m.comment !== null && (typeof m.comment !== 'string' || [...m.comment].length > 300)) return 'invalid';
  }
  return null;
}
const clean = (p: SubmissionPayload): SubmissionPayload => ({
  attendance: p.attendance.map((a) => ({ studentId: a.studentId, status: a.status as AttStatus, lateMinutes: a.status === 'late' ? a.lateMinutes ?? null : null, note: a.note?.trim() || null })),
  memo: p.memo.map((m) => ({ studentId: m.studentId, type: m.type, start: { surah: Number(m.start.surah), ayah: Number(m.start.ayah) }, end: { surah: Number(m.end.surah), ayah: Number(m.end.ayah) }, evalRank: m.evalRank === null || m.evalRank === undefined ? null : Number(m.evalRank), comment: m.comment?.trim() || null })),
});

/** Called by the phone server. Stores the submission as pending; nothing is counted yet. */
export function submitFromPhone(db: Db, tenantId: string, dev: TeacherDevice, i: SubmissionInput, now: () => string = nowIso): { ok: true; id: string; replaced: number } | { ok: false; error: SubmitFail } {
  const g = teacherGroup(db, tenantId, dev.staffId, i.groupId); if (!g) return { ok: false, error: 'not_found' };
  if (!isDate(i.date) || !isTime(i.startTime) || !isTime(i.endTime) || i.startTime >= i.endTime) return { ok: false, error: 'invalid' };
  const t = now(); if (i.date > localDay(t)) return { ok: false, error: 'future_date' };
  if (i.date < g.yearStart || i.date > g.yearEnd) return { ok: false, error: 'outside_year' };
  if (g.status === 'closed') return { ok: false, error: 'group_closed' };
  const bad = checkPayload(db, tenantId, g, i.date, i, now); if (bad) return { ok: false, error: bad };
  const id = newId(); const actor = 'phone:' + dev.id; let replaced = 0;
  db.transaction(() => {
    replaced = db.prepare("UPDATE phone_submission SET status='replaced', decided_at=?, decided_by=?, updated_at=?, updated_by=?, version=version+1 WHERE staff_member_id=? AND group_id=? AND session_date=? AND status='pending'")
      .run(t, actor, t, actor, dev.staffId, i.groupId, i.date).changes;
    db.prepare('INSERT INTO phone_submission(id,tenant_id,created_at,updated_at,created_by,updated_by,device_id,staff_member_id,group_id,branch_id,session_date,start_time,end_time,payload_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, tenantId, t, t, actor, actor, dev.id, dev.staffId, g.id, g.branchId, i.date, i.startTime, i.endTime, JSON.stringify(clean(i)));
    appendAudit(db, { tenant_id: tenantId, at: t, actor_id: actor, actor_role: 'phone', branch_id: g.branchId, action: 'phone.submit', entity_type: 'phone_submission', entity_id: id, before_json: null,
      after_json: JSON.stringify({ groupId: g.id, date: i.date, attendance: i.attendance.length, memo: i.memo.length, replaced }), reason: null });
  })();
  return { ok: true, id, replaced };
}

/** The teacher's recent submissions with their status (shown on the phone). */
export function teacherSubmissions(db: Db, tenantId: string, staffId: string, limit = 15) {
  return db.prepare(`SELECT s.id, s.session_date AS date, g.name AS groupName, s.status, s.decision_note AS note, s.created_at AS sentAt, s.decided_at AS decidedAt FROM phone_submission s JOIN study_group g ON g.id = s.group_id
    WHERE s.tenant_id = ? AND s.staff_member_id = ? AND s.status <> 'replaced' ORDER BY s.created_at DESC LIMIT ?`).all(tenantId, staffId, limit) as { id: string; date: string; groupName: string; status: string; note: string | null; sentAt: string; decidedAt: string | null }[];
}

// ---------------- desktop side ----------------
export interface SubmissionRow { id: string; date: string; groupId: string; groupName: string; branchName: string; teacher: string; sentAt: string; status: string; attendance: number; absent: number; memo: number; decidedAt: string | null; note: string | null }
const visible = (c: Ctx, branchId: string) => authorize(c.assignments, 'attendance.view', branchId).allowed;
const teacherName = "(SELECT p.given_name || ' ' || p.family_name FROM staff_member sm JOIN person p ON p.id = sm.person_id WHERE sm.id = s.staff_member_id)";

export function listSubmissions(c: Ctx, q: { status: 'pending' | 'decided' } = { status: 'pending' }): SubmissionRow[] {
  const rows = c.db.prepare(`SELECT s.id, s.session_date AS date, s.group_id AS groupId, g.name AS groupName, b.name AS branchName, s.branch_id AS branchId, ${teacherName} AS teacher, s.created_at AS sentAt, s.status, s.payload_json AS p, s.decided_at AS decidedAt, s.decision_note AS note
    FROM phone_submission s JOIN study_group g ON g.id = s.group_id JOIN branch b ON b.id = s.branch_id
    WHERE s.tenant_id = ? AND s.deleted_at IS NULL AND ${q.status === 'pending' ? "s.status = 'pending'" : "s.status IN ('confirmed','rejected')"} ORDER BY ${q.status === 'pending' ? 's.created_at' : 's.decided_at DESC'} LIMIT 200`).all(c.tenantId) as (Omit<SubmissionRow, 'attendance' | 'absent' | 'memo'> & { p: string; branchId: string })[];
  return rows.filter((r) => visible(c, r.branchId)).map(({ p, branchId: _b, ...r }) => { const j = JSON.parse(p) as SubmissionPayload; return { ...r, attendance: j.attendance.length, absent: j.attendance.filter((a) => a.status === 'absent').length, memo: j.memo.length }; });
}
export function pendingSubmissionCount(c: Ctx): number { return listSubmissions(c, { status: 'pending' }).length; }

export function getSubmission(c: Ctx, id: string) {
  const s = c.db.prepare(`SELECT s.id, s.session_date AS date, s.start_time AS startTime, s.end_time AS endTime, s.group_id AS groupId, g.name AS groupName, s.branch_id AS branchId, ${teacherName} AS teacher, s.created_at AS sentAt, s.status, s.payload_json AS p, s.version
    FROM phone_submission s JOIN study_group g ON g.id = s.group_id WHERE s.id = ? AND s.tenant_id = ? AND s.deleted_at IS NULL`).get(id, c.tenantId) as { id: string; date: string; startTime: string; endTime: string; groupId: string; groupName: string; branchId: string; teacher: string; sentAt: string; status: string; p: string; version: number } | undefined;
  if (!s || !visible(c, s.branchId)) return null;
  const sheet = getSheet(c, s.groupId, s.date); const names = new Map((sheet?.rows ?? []).map((r) => [r.studentId, r]));
  const nameOf = (sid: string) => names.get(sid)?.name ?? (c.db.prepare("SELECT p.given_name || ' ' || p.family_name AS n FROM student st JOIN person p ON p.id = st.person_id WHERE st.id = ?").get(sid) as { n: string } | undefined)?.n ?? '—';
  const j = JSON.parse(s.p) as SubmissionPayload; const scale = getMemoSettings(c);
  return { id: s.id, date: s.date, startTime: s.startTime, endTime: s.endTime, groupId: s.groupId, groupName: s.groupName, teacher: s.teacher, sentAt: s.sentAt, status: s.status, version: s.version,
    attendance: j.attendance.map((a) => ({ ...a, name: nameOf(a.studentId), studentNo: names.get(a.studentId)?.studentNo ?? '', alreadyRecorded: !!names.get(a.studentId)?.recordId })),
    memo: j.memo.map((m) => ({ ...m, name: nameOf(m.studentId), rangeText: rangeText(m), evalLabel: m.evalRank === null ? null : scale.labels[m.evalRank] ?? null })),
    sessionCancelled: sheet?.session?.status === 'cancelled' };
}

/** Confirm: write the (possibly edited) attendance and memorization with the normal rules, then close the submission. All or nothing. */
export function confirmSubmission(c: Ctx, id: string, edited: SubmissionPayload & { startTime: string; endTime: string; expectedVersion: number }): { ok: true; saved: { attendance: number; memo: number } } | { ok: false; error: DecideFail; detail?: string } {
  const s = c.db.prepare('SELECT id, status, branch_id AS branchId, group_id AS groupId, session_date AS date, staff_member_id AS staffId, version FROM phone_submission WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, c.tenantId) as { id: string; status: string; branchId: string; groupId: string; date: string; staffId: string; version: number } | undefined;
  if (!s || !visible(c, s.branchId)) return { ok: false, error: 'not_found' };
  if (s.status !== 'pending') return { ok: false, error: 'already_decided' };
  if (s.version !== edited.expectedVersion) return { ok: false, error: 'conflict' };
  if (!authorize(c.assignments, 'attendance.record', s.branchId).allowed || (edited.memo.length > 0 && !authorize(c.assignments, 'memorization.record', s.branchId).allowed)) return { ok: false, error: 'forbidden' };
  const p = clean(edited); const now = (c.now ?? nowIso)();
  class Stop extends Error { constructor(public code: string, public detail?: string) { super(code); } }
  try {
    c.db.transaction(() => {
      if (p.attendance.length) { const r = saveSheet(c, s.groupId, s.date, { startTime: edited.startTime, endTime: edited.endTime }, p.attendance); if (!r.ok) throw new Stop(r.error); }
      for (const m of p.memo) { const r = recordMemorization(c, { studentId: m.studentId, date: s.date, type: m.type, range: { start: m.start, end: m.end }, evalRank: m.evalRank, comment: m.comment }); if (!r.ok) throw new Stop(r.error, r.detail); }
      c.db.prepare("UPDATE phone_submission SET status='confirmed', decided_at=?, decided_by=?, updated_at=?, updated_by=?, version=version+1 WHERE id=? AND status='pending'").run(now, c.actorId, now, c.actorId, id);
      appendAudit(c.db, { tenant_id: c.tenantId, at: now, actor_id: c.actorId, actor_role: c.assignments.map((a: Assignment) => a.role).join(',') || 'none', branch_id: s.branchId, action: 'phone.confirm', entity_type: 'phone_submission', entity_id: id, before_json: null,
        after_json: JSON.stringify({ teacherId: s.staffId, groupId: s.groupId, date: s.date, attendance: p.attendance.length, memo: p.memo.length }), reason: null });
    })();
  } catch (e) { if (e instanceof Stop) return { ok: false, error: e.code, detail: e.detail }; throw e; }
  return { ok: true, saved: { attendance: p.attendance.length, memo: p.memo.length } };
}

export function rejectSubmission(c: Ctx, id: string, reason: string): { ok: true } | { ok: false; error: DecideFail } {
  const s = c.db.prepare('SELECT status, branch_id AS branchId FROM phone_submission WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, c.tenantId) as { status: string; branchId: string } | undefined;
  if (!s || !visible(c, s.branchId)) return { ok: false, error: 'not_found' };
  if (!authorize(c.assignments, 'attendance.record', s.branchId).allowed) return { ok: false, error: 'forbidden' };
  if (s.status !== 'pending') return { ok: false, error: 'already_decided' };
  const why = reason.trim(); if (!why || [...why].length > 300) return { ok: false, error: 'reason_required' };
  const now = (c.now ?? nowIso)();
  c.db.transaction(() => {
    c.db.prepare("UPDATE phone_submission SET status='rejected', decided_at=?, decided_by=?, decision_note=?, updated_at=?, updated_by=?, version=version+1 WHERE id=?").run(now, c.actorId, why, now, c.actorId, id);
    appendAudit(c.db, { tenant_id: c.tenantId, at: now, actor_id: c.actorId, actor_role: c.assignments.map((a: Assignment) => a.role).join(',') || 'none', branch_id: s.branchId, action: 'phone.reject', entity_type: 'phone_submission', entity_id: id, before_json: null, after_json: null, reason: why });
  })();
  return { ok: true };
}
