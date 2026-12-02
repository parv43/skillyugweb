import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getRequiredEnv } from "@/lib/razorpayServer";
import {
  createSupabaseAdmin,
  getAdminProfile,
  verifyAdminBatchScope,
  type AdminProfile,
} from "@/lib/adminAuth";

export interface TeacherProfile {
  id: string;
  userId: string;
  batchId: string;
  batchName?: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAssignment {
  id: string;
  teacherId: string;
  batchId: string;
  studentUserId: string | null;
  studentEmail: string;
  studentName: string;
  isActive: boolean;
  assignedAt: string;
  removedAt: string | null;
}

export interface TeacherReportEntry {
  id: string;
  reportId: string;
  studentUserId: string | null;
  studentEmail: string;
  studentName: string;
  attendanceStatus: "present" | "absent";
  conceptUnderstanding: number | null;
  activeParticipation: number | null;
  taskCompletion: number | null;
  learningProgress: number | null;
  overallSatisfaction: number | null;
  performanceNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface SnapshotEntry {
  studentEmail: string;
  studentName: string;
  attendanceStatus: "present" | "absent";
  conceptUnderstanding?: number | null;
  activeParticipation?: number | null;
  taskCompletion?: number | null;
  learningProgress?: number | null;
  overallSatisfaction?: number | null;
  performanceNote: string;
}

export interface ReportSnapshot {
  classDate: string;
  classNumber: number;
  lectureTitle: string;
  lectureDescription: string;
  totalAssignedStudents: number;
  presentCount: number;
  absentCount: number;
  entries: SnapshotEntry[];
}

export interface TeacherReportEditHistory {
  id: string;
  reportId: string;
  teacherId: string;
  batchId: string;
  editedByUserId: string | null;
  editedByName: string;
  editedByEmail: string;
  editedAt: string;
  previousSnapshot: ReportSnapshot;
  updatedSnapshot: ReportSnapshot;
}

export interface TeacherClassReport {
  id: string;
  teacherId: string;
  teacherName: string;
  batchId: string;
  classDate: string;
  classNumber: number;
  lectureTitle: string;
  lectureDescription: string;
  totalAssignedStudents: number;
  presentCount: number;
  absentCount: number;
  submittedAt: string;
  updatedAt: string;
  entries: TeacherReportEntry[];
  editHistory: TeacherReportEditHistory[];
}

export interface StudentPerformanceItem {
  reportId: string;
  teacherId: string;
  teacherName: string;
  classDate: string;
  classNumber: number;
  lectureTitle: string;
  lectureDescription: string;
  attendanceStatus: "present" | "absent";
  conceptUnderstanding: number | null;
  activeParticipation: number | null;
  taskCompletion: number | null;
  learningProgress: number | null;
  overallSatisfaction: number | null;
  performanceNote: string;
  submittedAt: string;
  updatedAt: string;
}

export function normalizeTeacherEmail(email?: string | null): string {
  return (email || "").trim().toLowerCase();
}

/**
 * Extract authenticated Supabase user via Bearer token or cookies.
 */
export async function getAuthenticatedUserFromRequest(request: NextRequest) {
  const admin = createSupabaseAdmin();

  const authHeader = request.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    const { data, error } = await admin.auth.getUser(token);
    if (!error && data.user) return data.user;
  }

  try {
    const cookieStore = await cookies();
    const supabaseClient = createServerClient(
      getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
      getRequiredEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      }
    );
    const { data, error } = await supabaseClient.auth.getUser();
    if (!error && data.user) return data.user;
  } catch {
    // Ignore cookie error
  }

  return null;
}

/**
 * Verifies caller is an authenticated Admin and enforces batch scope isolation.
 */
export async function requireBatchAdmin(
  request: NextRequest,
  requestedBatchId?: string | null
): Promise<
  | { ok: true; user: { id: string; email?: string }; adminProfile: AdminProfile; targetBatchId: string }
  | { ok: false; response: NextResponse }
> {
  const user = await getAuthenticatedUserFromRequest(request);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized. Administrator login required." }, { status: 401 }),
    };
  }

  const adminProfile = await getAdminProfile(user.id, user.email);
  if (!adminProfile || !adminProfile.isAdmin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden. Administrator privileges required." }, { status: 403 }),
    };
  }

  const targetBatchId = requestedBatchId?.trim() || adminProfile.assignedBatchId;
  if (!verifyAdminBatchScope(adminProfile, targetBatchId)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Forbidden. You are assigned to manage ${adminProfile.assignedBatchName} and cannot access another cohort.`,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user, adminProfile, targetBatchId };
}

/**
 * Resolves an active teacher profile strictly from public.teachers.
 */
export async function getTeacherProfile(
  userId: string,
  requireActive = true
): Promise<TeacherProfile | null> {
  if (!userId) return null;
  const admin = createSupabaseAdmin();

  let query = admin
    .from("teachers")
    .select("id, user_id, batch_id, name, email, is_active, created_at, updated_at")
    .eq("user_id", userId);

  if (requireActive) {
    query = query.eq("is_active", true);
  }

  const { data: row, error } = await query.maybeSingle();
  if (error || !row) return null;

  const { data: batchRow } = await admin
    .from("batches")
    .select("name, label")
    .eq("id", row.batch_id)
    .maybeSingle();

  return {
    id: row.id,
    userId: row.user_id,
    batchId: row.batch_id,
    batchName: batchRow?.label || batchRow?.name || "Skillyug Bootcamp",
    name: row.name,
    email: row.email,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Resolves a teacher profile by ID (used for Admin read-only preview & assignment updates).
 */
export async function getTeacherById(teacherId: string): Promise<TeacherProfile | null> {
  if (!teacherId) return null;
  const admin = createSupabaseAdmin();

  const { data: row, error } = await admin
    .from("teachers")
    .select("id, user_id, batch_id, name, email, is_active, created_at, updated_at")
    .eq("id", teacherId)
    .maybeSingle();

  if (error || !row) return null;

  const { data: batchRow } = await admin
    .from("batches")
    .select("name, label")
    .eq("id", row.batch_id)
    .maybeSingle();

  return {
    id: row.id,
    userId: row.user_id,
    batchId: row.batch_id,
    batchName: batchRow?.label || batchRow?.name || "Skillyug Bootcamp",
    name: row.name,
    email: row.email,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Checks whether an email belongs to a registered teacher account.
 */
export async function isEmailTeacher(email: string): Promise<boolean> {
  const norm = normalizeTeacherEmail(email);
  if (!norm) return false;
  const admin = createSupabaseAdmin();
  const { data } = await admin
    .from("teachers")
    .select("id")
    .eq("email", norm)
    .maybeSingle();
  return Boolean(data);
}

/**
 * Returns active (or all) student assignments for a teacher in a batch.
 */
export async function getTeacherAssignments(
  teacherId: string,
  batchId: string,
  activeOnly = true
): Promise<TeacherAssignment[]> {
  const admin = createSupabaseAdmin();
  let query = admin
    .from("teacher_student_assignments")
    .select("*")
    .eq("teacher_id", teacherId)
    .eq("batch_id", batchId)
    .order("student_name", { ascending: true });

  if (activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    teacherId: row.teacher_id,
    batchId: row.batch_id,
    studentUserId: row.student_user_id || null,
    studentEmail: row.student_email,
    studentName: row.student_name,
    isActive: Boolean(row.is_active),
    assignedAt: row.assigned_at,
    removedAt: row.removed_at || null,
  }));
}

/**
 * Fetches class reports along with entries and edit history, filtered server-side.
 */
export async function fetchTeacherReportsWithDetails(params: {
  batchId: string;
  teacherId?: string;
  studentEmail?: string;
  date?: string;
}): Promise<TeacherClassReport[]> {
  const admin = createSupabaseAdmin();
  const normStudentEmail = params.studentEmail ? normalizeTeacherEmail(params.studentEmail) : "";

  let filteredReportIds: string[] | null = null;
  if (normStudentEmail) {
    const { data: matchingEntries } = await admin
      .from("teacher_report_entries")
      .select("report_id")
      .eq("student_email", normStudentEmail);

    filteredReportIds = Array.from(new Set((matchingEntries || []).map((e) => e.report_id)));
    if (filteredReportIds.length === 0) return [];
  }

  let reportQuery = admin
    .from("teacher_class_reports")
    .select("*")
    .eq("batch_id", params.batchId)
    .order("class_date", { ascending: false })
    .order("class_number", { ascending: false });

  if (params.teacherId) {
    reportQuery = reportQuery.eq("teacher_id", params.teacherId);
  }
  if (params.date) {
    reportQuery = reportQuery.eq("class_date", params.date);
  }
  if (filteredReportIds) {
    reportQuery = reportQuery.in("id", filteredReportIds);
  }

  const { data: reports, error: reportsErr } = await reportQuery;
  if (reportsErr || !reports || reports.length === 0) return [];

  const reportIds = reports.map((r) => r.id);

  const [entriesRes, historyRes] = await Promise.all([
    admin
      .from("teacher_report_entries")
      .select("*")
      .in("report_id", reportIds)
      .order("student_name", { ascending: true }),
    admin
      .from("teacher_report_edit_history")
      .select("*")
      .in("report_id", reportIds)
      .order("edited_at", { ascending: false }),
  ]);

  const entriesByReport = new Map<string, TeacherReportEntry[]>();
  (entriesRes.data || []).forEach((e) => {
    const isAbsent = e.attendance_status === "absent";
    const list = entriesByReport.get(e.report_id) || [];
    list.push({
      id: e.id,
      reportId: e.report_id,
      studentUserId: e.student_user_id || null,
      studentEmail: e.student_email,
      studentName: e.student_name,
      attendanceStatus: isAbsent ? "absent" : "present",
      conceptUnderstanding: isAbsent ? null : (e.concept_understanding ?? null),
      activeParticipation: isAbsent ? null : (e.active_participation ?? null),
      taskCompletion: isAbsent ? null : (e.task_completion ?? null),
      learningProgress: isAbsent ? null : (e.learning_progress ?? null),
      overallSatisfaction: isAbsent ? null : (e.overall_satisfaction ?? null),
      performanceNote: e.performance_note || "",
      createdAt: e.created_at,
      updatedAt: e.updated_at,
    });
    entriesByReport.set(e.report_id, list);
  });

  const historyByReport = new Map<string, TeacherReportEditHistory[]>();
  (historyRes.data || []).forEach((h) => {
    const list = historyByReport.get(h.report_id) || [];
    list.push({
      id: h.id,
      reportId: h.report_id,
      teacherId: h.teacher_id,
      batchId: h.batch_id,
      editedByUserId: h.edited_by_user_id || null,
      editedByName: h.edited_by_name,
      editedByEmail: h.edited_by_email,
      editedAt: h.edited_at,
      previousSnapshot: h.previous_snapshot as ReportSnapshot,
      updatedSnapshot: h.updated_snapshot as ReportSnapshot,
    });
    historyByReport.set(h.report_id, list);
  });

  return reports.map((r) => ({
    id: r.id,
    teacherId: r.teacher_id,
    teacherName: r.teacher_name,
    batchId: r.batch_id,
    classDate: r.class_date,
    classNumber: r.class_number,
    lectureTitle: r.lecture_title,
    lectureDescription: r.lecture_description || "",
    totalAssignedStudents: r.total_assigned_students,
    presentCount: r.present_count,
    absentCount: r.absent_count,
    submittedAt: r.submitted_at,
    updatedAt: r.updated_at,
    entries: entriesByReport.get(r.id) || [],
    editHistory: historyByReport.get(r.id) || [],
  }));
}

/**
 * Extracts chronological performance & attendance history for an individual student.
 */
export function extractStudentPerformanceHistory(
  reports: TeacherClassReport[],
  studentEmail: string
): StudentPerformanceItem[] {
  const norm = normalizeTeacherEmail(studentEmail);
  if (!norm) return [];

  const history: StudentPerformanceItem[] = [];
  for (const report of reports) {
    const entry = report.entries.find((e) => normalizeTeacherEmail(e.studentEmail) === norm);
    if (entry) {
      history.push({
        reportId: report.id,
        teacherId: report.teacherId,
        teacherName: report.teacherName,
        classDate: report.classDate,
        classNumber: report.classNumber,
        lectureTitle: report.lectureTitle,
        lectureDescription: report.lectureDescription,
        attendanceStatus: entry.attendanceStatus,
        conceptUnderstanding: entry.conceptUnderstanding,
        activeParticipation: entry.activeParticipation,
        taskCompletion: entry.taskCompletion,
        learningProgress: entry.learningProgress,
        overallSatisfaction: entry.overallSatisfaction,
        performanceNote: entry.performanceNote,
        submittedAt: report.submittedAt,
        updatedAt: report.updatedAt,
      });
    }
  }
  return history;
}

export function buildReportSnapshot(report: {
  classDate: string;
  classNumber: number;
  lectureTitle: string;
  lectureDescription: string;
  totalAssignedStudents: number;
  presentCount: number;
  absentCount: number;
  entries: SnapshotEntry[];
}): ReportSnapshot {
  return {
    classDate: report.classDate,
    classNumber: report.classNumber,
    lectureTitle: report.lectureTitle,
    lectureDescription: report.lectureDescription,
    totalAssignedStudents: report.totalAssignedStudents,
    presentCount: report.presentCount,
    absentCount: report.absentCount,
    entries: report.entries.map((e) => ({
      studentEmail: e.studentEmail,
      studentName: e.studentName,
      attendanceStatus: e.attendanceStatus,
      conceptUnderstanding: e.conceptUnderstanding ?? null,
      activeParticipation: e.activeParticipation ?? null,
      taskCompletion: e.taskCompletion ?? null,
      learningProgress: e.learningProgress ?? null,
      overallSatisfaction: e.overallSatisfaction ?? null,
      performanceNote: e.performanceNote,
    })),
  };
}
