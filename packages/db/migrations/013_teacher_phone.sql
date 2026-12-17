-- 013_teacher_phone: the teacher phone version (OD-060, decided with the owner 2026-12-17).
-- A phone can now be linked to ONE teacher: it sees only that teacher's groups.
-- What a teacher sends (a day's attendance + memorization for one group) is kept as a SUBMISSION and counts nowhere
-- until an administrator confirms it; confirming writes the real records under the administrator's name.
ALTER TABLE phone_device ADD COLUMN staff_member_id TEXT REFERENCES staff_member(id);

CREATE TABLE phone_submission (
  id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 36 AND id = lower(id)),
  tenant_id TEXT NOT NULL REFERENCES association(id),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  created_at TEXT NOT NULL CHECK(created_at GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z'),
  updated_at TEXT NOT NULL CHECK(updated_at GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z'),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  deleted_at TEXT,
  deleted_by TEXT,
  device_id TEXT NOT NULL REFERENCES phone_device(id),
  staff_member_id TEXT NOT NULL REFERENCES staff_member(id),
  group_id TEXT NOT NULL REFERENCES study_group(id),
  branch_id TEXT NOT NULL REFERENCES branch(id),
  session_date TEXT NOT NULL CHECK(session_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  payload_json TEXT NOT NULL,                      -- {"attendance":[...], "memo":[...]} exactly as the teacher sent it
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','rejected','replaced')),
  decided_at TEXT,
  decided_by TEXT,
  decision_note TEXT CHECK(decision_note IS NULL OR length(decision_note) <= 300),
  CHECK((status = 'pending') = (decided_at IS NULL)),
  CHECK(status <> 'rejected' OR length(trim(ifnull(decision_note, ''))) > 0)
) STRICT;
CREATE INDEX ix_phone_submission_status ON phone_submission(tenant_id, status, created_at);
CREATE INDEX ix_phone_submission_group_day ON phone_submission(group_id, session_date);
CREATE TRIGGER trg_phone_submission_no_delete BEFORE DELETE ON phone_submission BEGIN SELECT RAISE(ABORT, 'phone_submission: physical delete not allowed'); END;
-- A decision is final: a confirmed, rejected or replaced submission cannot change again.
CREATE TRIGGER trg_phone_submission_final BEFORE UPDATE ON phone_submission WHEN OLD.status <> 'pending'
BEGIN SELECT RAISE(ABORT, 'phone_submission: already decided'); END;
