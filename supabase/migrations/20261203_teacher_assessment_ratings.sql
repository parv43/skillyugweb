-- ============================================================
-- SKILLYUG TEACHER PORTAL: 5-METRIC ASSESSMENT RATINGS
-- Additive, backwards-compatible migration:
-- - Nullable integer ratings (0-5) so Absent students and old
--   historical reports remain NULL without altering prior rows.
-- ============================================================

alter table public.teacher_report_entries
  add column if not exists concept_understanding smallint null
    check (concept_understanding is null or (concept_understanding between 0 and 5)),
  add column if not exists active_participation smallint null
    check (active_participation is null or (active_participation between 0 and 5)),
  add column if not exists task_completion smallint null
    check (task_completion is null or (task_completion between 0 and 5)),
  add column if not exists learning_progress smallint null
    check (learning_progress is null or (learning_progress between 0 and 5)),
  add column if not exists overall_satisfaction smallint null
    check (overall_satisfaction is null or (overall_satisfaction between 0 and 5));

-- Enforce rating integrity at DB level:
-- Students marked Absent MUST have blank (NULL) ratings across all five metrics.
alter table public.teacher_report_entries
  drop constraint if exists teacher_report_entries_absent_ratings_null;

alter table public.teacher_report_entries
  add constraint teacher_report_entries_absent_ratings_null
  check (
    attendance_status <> 'absent'
    or (
      concept_understanding is null
      and active_participation is null
      and task_completion is null
      and learning_progress is null
      and overall_satisfaction is null
    )
  );
