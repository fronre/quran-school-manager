import { useCallback, useEffect, useState } from 'react';
import { ATT_LABEL, type AttStatus } from './attApi';

/** «واردات المعلمين» (OD-060): what teachers sent from their phones. Nothing counts until someone here confirms it.
 *  The administrator can change a status or a note, drop a line, then confirm (written under their own name) or reject with a reason the teacher sees. */
interface Row { id: string; date: string; groupName: string; branchName: string; teacher: string; sentAt: string; status: string; attendance: number; absent: number; memo: number; decidedAt: string | null; note: string | null }
interface AttLine { studentId: string; name: string; studentNo: string; status: AttStatus; lateMinutes: number | null; note: string | null; alreadyRecorded: boolean }
interface MemoLine { studentId: string; name: string; type: 'new' | 'revision' | 'consolidation'; start: { surah: number; ayah: number }; end: { surah: number; ayah: number }; evalRank: number | null; evalLabel: string | null; comment: string | null; rangeText: string }
interface Sub { id: string; date: string; startTime: string; endTime: string; groupName: string; teacher: string; sentAt: string; status: string; version: number; attendance: AttLine[]; memo: MemoLine[]; sessionCancelled: boolean }
type Res = { ok: true } | { ok: false; error: string; detail?: string };
const call = <T,>(channel: string, payload?: unknown) => window.mishkat.invoke(channel, payload) as Promise<T>;
const stamp = (iso: string | null) => (iso ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '—');
const TYPE: Record<string, string> = { new: 'حفظ جديد', revision: 'مراجعة', consolidation: 'تثبيت' };
const ERR: Record<string, string> = {
  already_recorded: 'بعض هؤلاء الطلاب سُجّل حضورهم في البرنامج من قبل لهذا اليوم. أزيلوا علامة «يُحفظ» عنهم ثم أكّدوا.', already_decided: 'عُولج هذا الإرسال من قبل.', conflict: 'تغيّر هذا الإرسال (أرسل المعلم نسخة أحدث). أعيدوا فتحه.',
  forbidden: 'لا تملكون صلاحية تأكيد هذا (الحفظ يحتاج صلاحية تسجيل الحفظ).', not_found: 'لم يعد هذا الإرسال متاحاً.', cancelled: 'هذا اليوم مُعلَّم «بلا حصة» في البرنامج.', not_enrolled: 'أحد الطلاب لم يعد مسجَّلاً في الفوج في ذلك اليوم.',
  outside_year: 'التاريخ خارج العام الدراسي.', group_closed: 'الفوج مغلق.', invalid_range: 'مدى حفظ غير صحيح في أحد السطور.', eval_required: 'التقدير مطلوب للحفظ الجديد.', reason_required: 'اكتبوا سبب الرفض (حتى 300 حرف).', invalid: 'راجعوا الأوقات والملاحظات.',
};
const errText = (r: { error: string }) => ERR[r.error] ?? 'تعذّر تنفيذ الإجراء. بياناتكم الحالية سليمة.';
const NEXT: Record<AttStatus, AttStatus> = { present: 'absent', absent: 'late', late: 'excused', excused: 'present' };

function Review({ id, onDone }: { id: string; onDone: (msg: string) => void }) {
  const [s, setS] = useState<Sub | null | undefined>(undefined); const [att, setAtt] = useState<(AttLine & { keep: boolean })[]>([]); const [memo, setMemo] = useState<(MemoLine & { keep: boolean })[]>([]);
  const [times, setTimes] = useState({ startTime: '', endTime: '' }); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [rejecting, setRejecting] = useState(false); const [reason, setReason] = useState('');
  useEffect(() => { call<{ submission: Sub | null }>('teacherSub.get', { id }).then((r) => { const x = r.submission; setS(x); if (x) { setAtt(x.attendance.map((a) => ({ ...a, keep: !a.alreadyRecorded }))); setMemo(x.memo.map((m) => ({ ...m, keep: true }))); setTimes({ startTime: x.startTime, endTime: x.endTime }); } }); }, [id]);
  if (s === undefined) return null;
  if (s === null) return <div className="banner error">لم يعد هذا الإرسال متاحاً.</div>;
  const pending = s.status === 'pending';
  const setA = (i: number, p: Partial<AttLine & { keep: boolean }>) => setAtt((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  async function confirm() {
    setBusy(true); setErr(null);
    const r = await call<Res>('teacherSub.confirm', { id, expectedVersion: s!.version, ...times,
      attendance: att.filter((a) => a.keep).map((a) => ({ studentId: a.studentId, status: a.status, lateMinutes: a.status === 'late' ? a.lateMinutes : null, note: a.note })),
      memo: memo.filter((m) => m.keep).map((m) => ({ studentId: m.studentId, type: m.type, start: m.start, end: m.end, evalRank: m.evalRank, comment: m.comment })) });
    setBusy(false); if (r.ok) onDone(`أُكِّد إرسال ${s!.teacher} لفوج «${s!.groupName}» وحُفظ في البرنامج.`); else setErr(errText(r));
  }
  async function reject() { setBusy(true); setErr(null); const r = await call<Res>('teacherSub.reject', { id, reason }); setBusy(false); if (r.ok) onDone('رُفض الإرسال، وسيرى المعلم السبب على هاتفه.'); else setErr(errText(r)); }
  const kept = att.filter((a) => a.keep); const count = (st: AttStatus) => kept.filter((a) => a.status === st).length;
  return (
    <div className="att-sheet">
      <p className="helper">من <b>{s.teacher}</b> · فوج <b>{s.groupName}</b> · يوم <span className="num">{s.date}</span> · أُرسل <span className="num">{stamp(s.sentAt)}</span></p>
      {!pending && <div className="banner info">هذا الإرسال {s.status === 'confirmed' ? 'مؤكَّد' : 'مرفوض'}.</div>}
      {s.sessionCancelled && <div className="banner error">هذا اليوم مُعلَّم «بلا حصة» في البرنامج، فلا يُحفظ فيه حضور.</div>}
      {err && <div className="banner error" role="alert">{err}</div>}
      {att.length > 0 && <>
        <h3>الحضور</h3>
        <div className="grid-wrap"><table className="grid att-grid" aria-label="حضور مرسَل من المعلم"><thead><tr><th scope="col">يُحفظ</th><th scope="col">الرقم</th><th scope="col">الاسم</th><th scope="col">الحالة</th><th scope="col">ملاحظة</th></tr></thead>
          <tbody>{att.map((a, i) => (
            <tr key={a.studentId} className={`att-row att-row-${a.status}`}>
              <td><input type="checkbox" aria-label={`حفظ سطر ${a.name}`} checked={a.keep} disabled={!pending} onChange={(e) => setA(i, { keep: e.target.checked })} /></td>
              <td className="num">{a.studentNo}</td>
              <td><b>{a.name}</b>{a.alreadyRecorded && <small className="helper"> سُجّل في البرنامج من قبل</small>}</td>
              <td><div className="att-cell"><button type="button" className={`att-toggle att-${a.status}`} disabled={!pending} title="اضغطوا للتغيير" onClick={() => setA(i, { status: NEXT[a.status] })}>{a.status === 'present' ? '✓ حاضر' : a.status === 'absent' ? '✗ غائب' : ATT_LABEL[a.status]}</button>
                {a.status === 'late' && <input className="ltr att-min" inputMode="numeric" aria-label="دقائق التأخر" placeholder="دقائق" disabled={!pending} value={a.lateMinutes ?? ''} onChange={(e) => setA(i, { lateMinutes: e.target.value ? Number(e.target.value.replace(/\D/g, '').slice(0, 3)) : null })} />}</div></td>
              <td><input aria-label={`ملاحظة ${a.name}`} maxLength={300} disabled={!pending} value={a.note ?? ''} onChange={(e) => setA(i, { note: e.target.value || null })} /></td>
            </tr>))}</tbody></table>
          <div className="grid-foot"><span>يُحفظ <span className="num">{kept.length}</span> من <span className="num">{att.length}</span> · حاضر <span className="num">{count('present')}</span> · غائب <span className="num">{count('absent')}</span>{count('late') > 0 && <> · متأخر <span className="num">{count('late')}</span></>}{count('excused') > 0 && <> · بعذر <span className="num">{count('excused')}</span></>}</span></div></div>
        <div className="att-times"><label htmlFor="it1">وقت الحصة من</label><input id="it1" type="time" className="ltr" disabled={!pending} value={times.startTime} onChange={(e) => setTimes({ ...times, startTime: e.target.value })} /><label htmlFor="it2">إلى</label><input id="it2" type="time" className="ltr" disabled={!pending} value={times.endTime} onChange={(e) => setTimes({ ...times, endTime: e.target.value })} /></div>
      </>}
      {memo.length > 0 && <>
        <h3>الحفظ</h3>
        <div className="grid-wrap"><table className="grid" aria-label="حفظ مرسَل من المعلم"><thead><tr><th scope="col">يُحفظ</th><th scope="col">الطالب</th><th scope="col">النوع</th><th scope="col">المدى</th><th scope="col">التقدير</th></tr></thead>
          <tbody>{memo.map((m, i) => (
            <tr key={i}><td><input type="checkbox" aria-label={`حفظ سطر حفظ ${m.name}`} checked={m.keep} disabled={!pending} onChange={(e) => setMemo((l) => l.map((x, k) => (k === i ? { ...x, keep: e.target.checked } : x)))} /></td>
              <td><b>{m.name}</b></td><td>{TYPE[m.type]}</td><td>{m.rangeText}</td><td>{m.evalLabel ?? '—'}</td></tr>))}</tbody></table></div>
        <p className="helper">لتصحيح مدى أو تقدير: أزيلوا علامة «يُحفظ» عن السطر، ثم سجّلوه بأنفسكم من «الحفظ والتقييم» بعد التأكيد.</p>
      </>}
      {pending && !rejecting && (
        <div className="att-foot">
          <span className="helper">التأكيد يحفظ السطور المعلَّمة في البرنامج باسمكم، ويُذكر أن المعلم أرسلها.</span><span className="sp" />
          <button className="btn quiet" disabled={busy} onClick={() => setRejecting(true)}>رفض</button>
          <button className="btn primary" disabled={busy || (kept.length === 0 && !memo.some((m) => m.keep))} onClick={confirm}>{busy ? 'جارٍ الحفظ…' : 'تأكيد وحفظ'}</button>
        </div>
      )}
      {rejecting && (
        <section className="inline-panel" aria-label="رفض الإرسال"><h3>رفض الإرسال</h3>
          <div className="field"><label htmlFor="rr">السبب (يراه المعلم على هاتفه)</label><input id="rr" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></div>
          <div className="row"><button className="btn danger" disabled={busy || !reason.trim()} onClick={reject}>رفض</button><button className="btn" onClick={() => setRejecting(false)}>إلغاء</button></div>
        </section>
      )}
    </div>
  );
}

export function TeacherInbox({ onCount }: { onCount?: (n: number) => void }) {
  const [tab, setTab] = useState<'pending' | 'decided'>('pending'); const [rows, setRows] = useState<Row[] | null>(null); const [open, setOpen] = useState<string | null>(null); const [note, setNote] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await call<{ rows: Row[] }>('teacherSub.list', { status: tab }); setRows(r.rows); if (tab === 'pending') onCount?.(r.rows.length); }, [tab, onCount]);
  useEffect(() => { load(); const t = setInterval(() => { if (!open) load(); }, 20000); return () => clearInterval(t); }, [load, open]);
  if (open) return (<div className="students"><p><button className="btn quiet" onClick={() => { setOpen(null); load(); }}>→ كل الواردات</button></p><Review id={open} onDone={(m) => { setNote(m); setOpen(null); load(); }} /></div>);
  return (
    <div className="students">
      <div className="filters"><div className="seg" role="group" aria-label="العرض"><button aria-pressed={tab === 'pending'} onClick={() => setTab('pending')}>تنتظر التأكيد</button><button aria-pressed={tab === 'decided'} onClick={() => setTab('decided')}>تمت معالجتها</button></div></div>
      {note && <div className="banner info" role="status">{note}</div>}
      {rows === null ? null : rows.length === 0 ? (
        <div className="empty"><div className="niche" aria-hidden="true" /><h2>{tab === 'pending' ? 'لا شيء ينتظر التأكيد' : 'لا شيء بعد'}</h2><p>يرسل المعلمون الحضور والحفظ من هواتفهم عبر واي فاي الجمعية، فيظهر هنا. اربطوا هاتف كل معلم من الإعدادات ← نسخة الهاتف.</p></div>
      ) : (
        <div className="grid-wrap"><table className="grid" aria-label="واردات المعلمين"><thead><tr><th scope="col">اليوم</th><th scope="col">الفوج</th><th scope="col">المعلم</th><th scope="col">الحضور</th><th scope="col">الحفظ</th><th scope="col">{tab === 'pending' ? 'أُرسل' : 'النتيجة'}</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="clickable" onClick={() => { setNote(null); setOpen(r.id); }}><td className="num">{r.date}</td><td><b>{r.groupName}</b> <small className="helper">{r.branchName}</small></td><td>{r.teacher}</td>
              <td>{r.attendance ? <><span className="num">{r.attendance}</span> طالب{r.absent ? <> · غائب <span className="num">{r.absent}</span></> : null}</> : '—'}</td><td className="num">{r.memo || '—'}</td>
              <td>{tab === 'pending' ? <span className="num">{stamp(r.sentAt)}</span> : <span className={`badge ${r.status === 'confirmed' ? 'ok' : 'bad'}`}><i aria-hidden="true" />{r.status === 'confirmed' ? 'مؤكَّد' : 'مرفوض'}{r.note ? ': ' + r.note : ''}</span>}</td></tr>))}</tbody></table></div>
      )}
    </div>
  );
}
