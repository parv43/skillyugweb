-- ============================================================
-- ROLLBACK FOR: 20261203_teacher_assessment_ratings.sql
-- Safely removes the 5 assessment rating columns and check
-- constraint from teacher_report_entries while preserving all
-- existing reports, attendance, notes, edit history, and
-- other production tables.
-- ============================================================

alter table public.teacher_report_entries
  drop constraint if exists teacher_report_entries_absent_ratings_null;

alter table public.teacher_report_entries
  drop column if exists concept_understanding,
  drop column if exists active_participation,
  drop column if exists task_completion,
  drop column if exists learning_progress,
  drop column if exists overall_satisfaction;
