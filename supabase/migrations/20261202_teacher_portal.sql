-- ============================================================
-- SKILLYUG TEACHER PORTAL SCHEMA & RLS
-- Normalized tables with strict batch isolation, soft-deactivation
-- of student assignments, duplicate class-number prevention, and
-- immutable report edit history.
-- ============================================================

-- 1. Teachers table (batch-scoped, separate from admins & slot_bookings)
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  name text not null,
  email text not null unique,
  is_active boolean not null default true,
  created_by_admin_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_teachers_batch_active
  on public.teachers (batch_id, is_active);

-- 2. Teacher <-> Existing Student assignments
-- Deactivating (is_active = false, removed_at = now()) removes the student
-- from future reports while preserving all historical data.
create table if not exists public.teacher_student_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  student_user_id uuid references auth.users(id) on delete set null,
  student_email text not null,
  student_name text not null,
  is_active boolean not null default true,
  assigned_at timestamptz not null default now(),
  removed_at timestamptz
);

create unique index if not exists idx_teacher_assignments_active_unique
  on public.teacher_student_assignments (teacher_id, batch_id, student_email)
  where is_active = true;

create index if not exists idx_teacher_assignments_teacher_active
  on public.teacher_student_assignments (teacher_id, is_active);

create index if not exists idx_teacher_assignments_batch_email
  on public.teacher_student_assignments (batch_id, student_email);

-- 3. Submitted Daily Class Reports
-- Prevents duplicate class numbers per teacher & batch.
create table if not exists public.teacher_class_reports (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  teacher_name text not null,
  batch_id uuid not null references public.batches(id) on delete cascade,
  class_date date not null,
  class_number integer not null check (class_number >= 1),
  lecture_title text not null,
  lecture_description text not null default '',
  total_assigned_students integer not null default 0 check (total_assigned_students >= 0),
  present_count integer not null default 0 check (present_count >= 0),
  absent_count integer not null default 0 check (absent_count >= 0),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_class_reports_unique_class_num unique (teacher_id, batch_id, class_number)
);

create index if not exists idx_teacher_reports_batch_teacher_date
  on public.teacher_class_reports (batch_id, teacher_id, class_date desc);

-- 4. Individual Student Attendance & Performance Notes per Report
create table if not exists public.teacher_report_entries (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.teacher_class_reports(id) on delete cascade,
  student_user_id uuid references auth.users(id) on delete set null,
  student_email text not null,
  student_name text not null,
  attendance_status text not null check (attendance_status in ('present', 'absent')),
  performance_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_report_entries_unique_student unique (report_id, student_email)
);

create index if not exists idx_teacher_report_entries_report
  on public.teacher_report_entries (report_id);

create index if not exists idx_teacher_report_entries_student_email
  on public.teacher_report_entries (student_email);

-- 5. Immutable Edit History for Teacher Class Reports
create table if not exists public.teacher_report_edit_history (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.teacher_class_reports(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  batch_id uuid not null references public.batches(id) on delete cascade,
  edited_by_user_id uuid references auth.users(id) on delete set null,
  edited_by_name text not null,
  edited_by_email text not null,
  edited_at timestamptz not null default now(),
  previous_snapshot jsonb not null,
  updated_snapshot jsonb not null
);

create index if not exists idx_teacher_report_history_report
  on public.teacher_report_edit_history (report_id, edited_at desc);

-- 6. Strict Row Level Security (All access enforced server-side via Next.js APIs)
alter table public.teachers enable row level security;
alter table public.teacher_student_assignments enable row level security;
alter table public.teacher_class_reports enable row level security;
alter table public.teacher_report_entries enable row level security;
alter table public.teacher_report_edit_history enable row level security;
