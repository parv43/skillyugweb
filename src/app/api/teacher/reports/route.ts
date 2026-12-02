import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/adminAuth";
import {
  getAuthenticatedUserFromRequest,
  getTeacherProfile,
  getTeacherAssignments,
  fetchTeacherReportsWithDetails,
  normalizeTeacherEmail,
  buildReportSnapshot,
  type SnapshotEntry,
} from "@/lib/teacherPortal";
import {
  ASSESSMENT_QUESTIONS,
  createEmptyRatings,
  hasAllRatingsValid,
  hasAnyRatingValue,
  type AssessmentRatings,
} from "@/lib/teacherAssessment";

export const runtime = "nodejs";

interface EntryInput {
  studentEmail?: string;
  attendanceStatus?: string;
  performanceNote?: string;
  conceptUnderstanding?: unknown;
  activeParticipation?: unknown;
  taskCompletion?: unknown;
  learningProgress?: unknown;
  overallSatisfaction?: unknown;
}

interface ParsedEntryValue extends AssessmentRatings {
  attendanceStatus: "present" | "absent";
  performanceNote: string;
}

function parseEntriesInput(entries: EntryInput[]): {
  map: Map<string, ParsedEntryValue>;
  error?: string;
} {
  const map = new Map<string, ParsedEntryValue>();

  for (const entry of entries) {
    const email = normalizeTeacherEmail(entry.studentEmail);
    if (!email) {
      return { map, error: "Each attendance entry must include a valid studentEmail." };
    }
    if (map.has(email)) {
      return { map, error: `Duplicate attendance entry provided for student "${email}".` };
    }
    if (entry.attendanceStatus !== "present" && entry.attendanceStatus !== "absent") {
      return {
        map,
        error: `Attendance status for "${email}" must be explicitly set to 'present' or 'absent'.`,
      };
    }

    const rawRatings: AssessmentRatings = {
      conceptUnderstanding:
        entry.conceptUnderstanding === undefined ? null : (entry.conceptUnderstanding as number | null),
      activeParticipation:
        entry.activeParticipation === undefined ? null : (entry.activeParticipation as number | null),
      taskCompletion:
        entry.taskCompletion === undefined ? null : (entry.taskCompletion as number | null),
      learningProgress:
        entry.learningProgress === undefined ? null : (entry.learningProgress as number | null),
      overallSatisfaction:
        entry.overallSatisfaction === undefined ? null : (entry.overallSatisfaction as number | null),
    };

    if (entry.attendanceStatus === "absent") {
      if (hasAnyRatingValue(rawRatings)) {
        return {
          map,
          error: `Absent student "${email}" cannot receive assessment ratings; all ratings must remain blank.`,
        };
      }
      map.set(email, {
        attendanceStatus: "absent",
        ...createEmptyRatings(),
        performanceNote:
          typeof entry.performanceNote === "string"
            ? entry.performanceNote.trim().slice(0, 500)
            : "",
      });
    } else {
      if (!hasAllRatingsValid(rawRatings)) {
        const missingLabels = ASSESSMENT_QUESTIONS.filter(
          (q) =>
            typeof rawRatings[q.key] !== "number" ||
            !Number.isInteger(rawRatings[q.key]) ||
            (rawRatings[q.key] as number) < 0 ||
            (rawRatings[q.key] as number) > 5
        )
          .map((q) => q.label)
          .join(", ");
        return {
          map,
          error: `All five assessment ratings (0–5) are required for present student "${email}". Missing/invalid: ${missingLabels}.`,
        };
      }
      map.set(email, {
        attendanceStatus: "present",
        conceptUnderstanding: rawRatings.conceptUnderstanding,
        activeParticipation: rawRatings.activeParticipation,
        taskCompletion: rawRatings.taskCompletion,
        learningProgress: rawRatings.learningProgress,
        overallSatisfaction: rawRatings.overallSatisfaction,
        performanceNote:
          typeof entry.performanceNote === "string"
            ? entry.performanceNote.trim().slice(0, 500)
            : "",
      });
    }
  }

  return { map };
}

function validateReportBody(body: Record<string, unknown>, requireEntriesArray: boolean) {
  const classDate = typeof body.classDate === "string" ? body.classDate.trim() : "";
  const classNumberRaw = Number(body.classNumber);
  const lectureTitle = typeof body.lectureTitle === "string" ? body.lectureTitle.trim() : "";
  const lectureDescription =
    typeof body.lectureDescription === "string" ? body.lectureDescription.trim() : "";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(classDate)) {
    return { error: "Please enter a valid class date (YYYY-MM-DD)." };
  }
  if (!Number.isInteger(classNumberRaw) || classNumberRaw < 1) {
    return { error: "Class number must be a whole number (1 or higher)." };
  }
  if (!lectureTitle || lectureTitle.length < 2) {
    return { error: "Please enter a lecture title." };
  }

  const hasEntriesArray = Array.isArray(body.entries);
  if (requireEntriesArray && !hasEntriesArray) {
    return { error: "Attendance entries array is required for all assigned students." };
  }

  if (body.entries !== undefined && !hasEntriesArray) {
    return { error: "Invalid attendance entries format." };
  }

  const entriesInput: EntryInput[] = hasEntriesArray ? (body.entries as EntryInput[]) : [];
  const parsedEntries = parseEntriesInput(entriesInput);
  if (parsedEntries.error) {
    return { error: parsedEntries.error };
  }

  return {
    classDate,
    classNumber: classNumberRaw,
    lectureTitle,
    lectureDescription,
    hasEntriesArray,
    inputByEmail: parsedEntries.map,
  };
}

/**
 * POST /api/teacher/reports
 * Strictly active teacher only. Submits a new class report covering all assigned students.
 * Enforces unique (teacher_id, batch_id, class_number).
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Teacher login required." }, { status: 401 });
    }

    const teacher = await getTeacherProfile(user.id, true);
    if (!teacher) {
      return NextResponse.json(
        { error: "Forbidden. Only active teachers can submit class reports." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const parsed = validateReportBody(body, true);
    if ("error" in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { classDate, classNumber, lectureTitle, lectureDescription, inputByEmail } = parsed;
    const admin = createSupabaseAdmin();

    // 1. Check duplicate class number for the same teacher & batch
    const { data: duplicateReport, error: dupErr } = await admin
      .from("teacher_class_reports")
      .select("id")
      .eq("teacher_id", teacher.id)
      .eq("batch_id", teacher.batchId)
      .eq("class_number", classNumber)
      .maybeSingle();

    if (dupErr) {
      return NextResponse.json(
        { error: `Failed to validate class number uniqueness: ${dupErr.message}` },
        { status: 500 }
      );
    }

    if (duplicateReport) {
      return NextResponse.json(
        {
          error: `Class #${classNumber} already has a submitted report. Please edit the existing report or enter a new class number.`,
        },
        { status: 409 }
      );
    }

    // 2. Load server-authoritative assigned students (teacher cannot add/remove students)
    const assignedStudents = await getTeacherAssignments(teacher.id, teacher.batchId, true);
    if (assignedStudents.length === 0) {
      return NextResponse.json(
        { error: "No students are currently assigned to you. Contact an administrator." },
        { status: 400 }
      );
    }

    // Reject submission if any currently assigned student is missing from attendance entries
    const missingStudents = assignedStudents.filter(
      (student) => !inputByEmail.has(normalizeTeacherEmail(student.studentEmail))
    );
    if (missingStudents.length > 0) {
      const missingNames = missingStudents.map((s) => s.studentName).join(", ");
      return NextResponse.json(
        {
          error: `Attendance entries are required for all assigned students. Missing: ${missingNames}.`,
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    let presentCount = 0;
    let absentCount = 0;

    const preparedEntries = assignedStudents.map((student) => {
      const email = normalizeTeacherEmail(student.studentEmail);
      const submitted = inputByEmail.get(email)!;
      const attendanceStatus = submitted.attendanceStatus;
      const performanceNote = submitted.performanceNote;

      if (attendanceStatus === "present") presentCount += 1;
      else absentCount += 1;

      return {
        student_user_id: student.studentUserId,
        student_email: email,
        student_name: student.studentName,
        attendance_status: attendanceStatus,
        concept_understanding: attendanceStatus === "absent" ? null : submitted.conceptUnderstanding,
        active_participation: attendanceStatus === "absent" ? null : submitted.activeParticipation,
        task_completion: attendanceStatus === "absent" ? null : submitted.taskCompletion,
        learning_progress: attendanceStatus === "absent" ? null : submitted.learningProgress,
        overall_satisfaction: attendanceStatus === "absent" ? null : submitted.overallSatisfaction,
        performance_note: performanceNote,
        created_at: now,
        updated_at: now,
      };
    });

    // 3. Insert report header
    const { data: insertedReport, error: reportErr } = await admin
      .from("teacher_class_reports")
      .insert([
        {
          teacher_id: teacher.id,
          teacher_name: teacher.name,
          batch_id: teacher.batchId,
          class_date: classDate,
          class_number: classNumber,
          lecture_title: lectureTitle,
          lecture_description: lectureDescription,
          total_assigned_students: preparedEntries.length,
          present_count: presentCount,
          absent_count: absentCount,
          submitted_at: now,
          updated_at: now,
        },
      ])
      .select("*")
      .single();

    if (reportErr || !insertedReport) {
      if (reportErr?.code === "23505") {
        return NextResponse.json(
          {
            error: `Class #${classNumber} already has a submitted report for this cohort.`,
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: reportErr?.message || "Failed to save class report." },
        { status: 500 }
      );
    }

    // 4. Insert per-student attendance & performance entries
    const { error: entriesErr } = await admin
      .from("teacher_report_entries")
      .insert(
        preparedEntries.map((entry) => ({
          ...entry,
          report_id: insertedReport.id,
        }))
      );

    if (entriesErr) {
      await admin.from("teacher_class_reports").delete().eq("id", insertedReport.id);
      return NextResponse.json(
        { error: `Failed to save student attendance entries: ${entriesErr.message}` },
        { status: 500 }
      );
    }

    const reports = await fetchTeacherReportsWithDetails({
      batchId: teacher.batchId,
      teacherId: teacher.id,
    });
    const createdReport = reports.find((r) => r.id === insertedReport.id) || null;

    return NextResponse.json({
      success: true,
      report: createdReport,
      message: `Class #${classNumber} report submitted successfully.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to submit class report.";
    console.error("[Teacher Reports POST] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * PATCH /api/teacher/reports
 * Strictly active teacher only. Updates an existing report owned by this teacher,
 * preserves historical students in the report, enforces unique class number,
 * and records an immutable snapshot in teacher_report_edit_history.
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Teacher login required." }, { status: 401 });
    }

    const teacher = await getTeacherProfile(user.id, true);
    if (!teacher) {
      return NextResponse.json(
        { error: "Forbidden. Only active teachers can edit class reports." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const reportId = typeof body.reportId === "string" ? body.reportId.trim() : "";
    if (!reportId) {
      return NextResponse.json({ error: "reportId is required." }, { status: 400 });
    }

    const parsed = validateReportBody(body, true);
    if ("error" in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { classDate, classNumber, lectureTitle, lectureDescription, inputByEmail } = parsed;
    const admin = createSupabaseAdmin();

    // 1. Verify report belongs to this teacher & batch
    const { data: existingReport, error: existingErr } = await admin
      .from("teacher_class_reports")
      .select("*")
      .eq("id", reportId)
      .eq("teacher_id", teacher.id)
      .eq("batch_id", teacher.batchId)
      .maybeSingle();

    if (existingErr || !existingReport) {
      return NextResponse.json(
        { error: "Report not found or you do not have permission to edit it." },
        { status: 404 }
      );
    }

    // 2. Check duplicate class number if changed
    if (classNumber !== existingReport.class_number) {
      const { data: duplicate, error: dupErr } = await admin
        .from("teacher_class_reports")
        .select("id")
        .eq("teacher_id", teacher.id)
        .eq("batch_id", teacher.batchId)
        .eq("class_number", classNumber)
        .neq("id", reportId)
        .maybeSingle();

      if (dupErr) {
        return NextResponse.json(
          { error: `Failed to validate class number uniqueness: ${dupErr.message}` },
          { status: 500 }
        );
      }

      if (duplicate) {
        return NextResponse.json(
          { error: `Class #${classNumber} already exists. Choose a unique class number.` },
          { status: 409 }
        );
      }
    }

    // 3. Load existing entries for this report (preserve historical student roster for this class)
    const { data: existingEntries, error: entriesLoadErr } = await admin
      .from("teacher_report_entries")
      .select("*")
      .eq("report_id", reportId)
      .order("student_name", { ascending: true });

    if (entriesLoadErr || !existingEntries) {
      return NextResponse.json({ error: "Failed to load report entries." }, { status: 500 });
    }

    // Require explicit attendance entry for every student recorded in this report
    const missingFromEdit = existingEntries.filter(
      (entry) => !inputByEmail.has(normalizeTeacherEmail(entry.student_email))
    );
    if (missingFromEdit.length > 0) {
      const missingNames = missingFromEdit.map((e) => e.student_name).join(", ");
      return NextResponse.json(
        {
          error: `Attendance entries are required for all students in this report. Missing: ${missingNames}.`,
        },
        { status: 400 }
      );
    }

    const previousSnapshot = buildReportSnapshot({
      classDate: existingReport.class_date,
      classNumber: existingReport.class_number,
      lectureTitle: existingReport.lecture_title,
      lectureDescription: existingReport.lecture_description || "",
      totalAssignedStudents: existingReport.total_assigned_students,
      presentCount: existingReport.present_count,
      absentCount: existingReport.absent_count,
      entries: existingEntries.map((e) => {
        const isAbsent = e.attendance_status === "absent";
        return {
          studentEmail: e.student_email,
          studentName: e.student_name,
          attendanceStatus: isAbsent ? "absent" : "present",
          conceptUnderstanding: isAbsent ? null : (e.concept_understanding ?? null),
          activeParticipation: isAbsent ? null : (e.active_participation ?? null),
          taskCompletion: isAbsent ? null : (e.task_completion ?? null),
          learningProgress: isAbsent ? null : (e.learning_progress ?? null),
          overallSatisfaction: isAbsent ? null : (e.overall_satisfaction ?? null),
          performanceNote: e.performance_note || "",
        };
      }),
    });

    const now = new Date().toISOString();
    let presentCount = 0;
    let absentCount = 0;

    const updatedEntriesForSnapshot: SnapshotEntry[] = [];

    const entriesToUpsert = existingEntries.map((existingEntry) => {
      const email = normalizeTeacherEmail(existingEntry.student_email);
      const submitted = inputByEmail.get(email)!;
      const nextStatus = submitted.attendanceStatus;
      const nextNote = submitted.performanceNote;
      const nextConcept = nextStatus === "absent" ? null : submitted.conceptUnderstanding;
      const nextParticipation = nextStatus === "absent" ? null : submitted.activeParticipation;
      const nextTask = nextStatus === "absent" ? null : submitted.taskCompletion;
      const nextProgress = nextStatus === "absent" ? null : submitted.learningProgress;
      const nextSatisfaction = nextStatus === "absent" ? null : submitted.overallSatisfaction;

      if (nextStatus === "present") presentCount += 1;
      else absentCount += 1;

      updatedEntriesForSnapshot.push({
        studentEmail: email,
        studentName: existingEntry.student_name,
        attendanceStatus: nextStatus,
        conceptUnderstanding: nextConcept,
        activeParticipation: nextParticipation,
        taskCompletion: nextTask,
        learningProgress: nextProgress,
        overallSatisfaction: nextSatisfaction,
        performanceNote: nextNote,
      });

      return {
        id: existingEntry.id,
        report_id: reportId,
        student_user_id: existingEntry.student_user_id,
        student_email: existingEntry.student_email,
        student_name: existingEntry.student_name,
        attendance_status: nextStatus,
        concept_understanding: nextConcept,
        active_participation: nextParticipation,
        task_completion: nextTask,
        learning_progress: nextProgress,
        overall_satisfaction: nextSatisfaction,
        performance_note: nextNote,
        created_at: existingEntry.created_at,
        updated_at: now,
      };
    });

    // 4. Update report header FIRST (catches unique class_number 23505 before modifying entries)
    const { data: updatedHeader, error: updateReportErr } = await admin
      .from("teacher_class_reports")
      .update({
        class_date: classDate,
        class_number: classNumber,
        lecture_title: lectureTitle,
        lecture_description: lectureDescription,
        total_assigned_students: existingEntries.length,
        present_count: presentCount,
        absent_count: absentCount,
        updated_at: now,
      })
      .eq("id", reportId)
      .eq("teacher_id", teacher.id)
      .eq("batch_id", teacher.batchId)
      .eq("updated_at", existingReport.updated_at)
      .select("id")
      .maybeSingle();

    if (updateReportErr) {
      if (updateReportErr.code === "23505") {
        return NextResponse.json(
          { error: `Class #${classNumber} already exists for your batch.` },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: updateReportErr.message || "Failed to update class report." },
        { status: 500 }
      );
    }

    if (!updatedHeader) {
      return NextResponse.json(
        { error: "This report was modified concurrently. Please refresh and try again." },
        { status: 409 }
      );
    }

    // Helper to restore report header on downstream error (prevents partial updates)
    const rollbackHeader = async () => {
      await admin
        .from("teacher_class_reports")
        .update({
          class_date: existingReport.class_date,
          class_number: existingReport.class_number,
          lecture_title: existingReport.lecture_title,
          lecture_description: existingReport.lecture_description,
          total_assigned_students: existingReport.total_assigned_students,
          present_count: existingReport.present_count,
          absent_count: existingReport.absent_count,
          updated_at: existingReport.updated_at,
        })
        .eq("id", reportId);
    };

    // 5. Batch-update all student entries in a single atomic upsert statement
    if (entriesToUpsert.length > 0) {
      const { error: entriesUpsertErr } = await admin
        .from("teacher_report_entries")
        .upsert(entriesToUpsert, { onConflict: "id" });

      if (entriesUpsertErr) {
        await rollbackHeader();
        return NextResponse.json(
          { error: `Failed to update student entries: ${entriesUpsertErr.message}` },
          { status: 500 }
        );
      }
    }

    const updatedSnapshot = buildReportSnapshot({
      classDate,
      classNumber,
      lectureTitle,
      lectureDescription,
      totalAssignedStudents: existingEntries.length,
      presentCount,
      absentCount,
      entries: updatedEntriesForSnapshot,
    });

    // 6. Append immutable edit history record; roll back entries & header if history insert fails
    const { error: historyErr } = await admin.from("teacher_report_edit_history").insert([
      {
        report_id: reportId,
        teacher_id: teacher.id,
        batch_id: teacher.batchId,
        edited_by_user_id: teacher.userId,
        edited_by_name: teacher.name,
        edited_by_email: teacher.email,
        edited_at: now,
        previous_snapshot: previousSnapshot,
        updated_snapshot: updatedSnapshot,
      },
    ]);

    if (historyErr) {
      if (existingEntries.length > 0) {
        await admin
          .from("teacher_report_entries")
          .upsert(existingEntries, { onConflict: "id" });
      }
      await rollbackHeader();
      return NextResponse.json(
        { error: `Failed to record report edit history: ${historyErr.message}` },
        { status: 500 }
      );
    }

    const reports = await fetchTeacherReportsWithDetails({
      batchId: teacher.batchId,
      teacherId: teacher.id,
    });
    const updatedReport = reports.find((r) => r.id === reportId) || null;

    return NextResponse.json({
      success: true,
      report: updatedReport,
      message: `Class #${classNumber} report updated and edit history recorded.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update class report.";
    console.error("[Teacher Reports PATCH] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
