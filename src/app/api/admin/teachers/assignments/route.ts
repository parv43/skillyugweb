import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/adminAuth";
import {
  requireBatchAdmin,
  normalizeTeacherEmail,
  getTeacherAssignments,
} from "@/lib/teacherPortal";

export const runtime = "nodejs";

/**
 * Updates assigned students for a teacher.
 * Removing a student strictly deactivates the assignment (is_active = false, removed_at = now)
 * so historical reports and entries remain untouched.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const auth = await requireBatchAdmin(request, body.batchId);
    if (!auth.ok) return auth.response;

    const { targetBatchId } = auth;
    const teacherId = typeof body.teacherId === "string" ? body.teacherId.trim() : "";
    const studentEmailsInput: string[] = Array.isArray(body.studentEmails) ? body.studentEmails : [];

    if (!teacherId) {
      return NextResponse.json({ error: "teacherId is required." }, { status: 400 });
    }

    const admin = createSupabaseAdmin();

    // 1. Verify teacher belongs to admin's batch
    const { data: teacherRow, error: teacherErr } = await admin
      .from("teachers")
      .select("id, name, batch_id")
      .eq("id", teacherId)
      .eq("batch_id", targetBatchId)
      .maybeSingle();

    if (teacherErr || !teacherRow) {
      return NextResponse.json(
        { error: "Teacher not found in this batch." },
        { status: 404 }
      );
    }

    // 2. Fetch existing enrolled students from slot_bookings (source of truth, never duplicates)
    const { data: bookings, error: bookingsErr } = await admin
      .from("slot_bookings")
      .select("user_id, email, name")
      .eq("batch_id", targetBatchId);

    if (bookingsErr) {
      return NextResponse.json(
        { error: "Failed to verify existing enrolled students." },
        { status: 500 }
      );
    }

    const validStudentsByEmail = new Map<
      string,
      { userId: string | null; email: string; name: string }
    >();
    (bookings || []).forEach((b) => {
      const email = normalizeTeacherEmail(b.email);
      if (email && !validStudentsByEmail.has(email)) {
        validStudentsByEmail.set(email, {
          userId: b.user_id || null,
          email,
          name: b.name || email,
        });
      }
    });

    const desiredEmails = new Set(
      studentEmailsInput
        .map((e) => normalizeTeacherEmail(e))
        .filter((e) => validStudentsByEmail.has(e))
    );

    // 3. Fetch currently active assignments only so deactivated historical rows remain immutable
    const activeAssignments = await getTeacherAssignments(teacherId, targetBatchId, true);
    const activeByEmail = new Map(
      activeAssignments.map((a) => [normalizeTeacherEmail(a.studentEmail), a])
    );

    const now = new Date().toISOString();
    const toInsert: Array<{
      teacher_id: string;
      batch_id: string;
      student_user_id: string | null;
      student_email: string;
      student_name: string;
      is_active: boolean;
      assigned_at: string;
      removed_at: null;
    }> = [];
    const idsToDeactivate: string[] = [];

    // Insert new active assignments for desired students not currently active
    // (Partial unique index on is_active = true permits historical deactivated rows)
    for (const email of desiredEmails) {
      if (!activeByEmail.has(email)) {
        const student = validStudentsByEmail.get(email)!;
        toInsert.push({
          teacher_id: teacherId,
          batch_id: targetBatchId,
          student_user_id: student.userId,
          student_email: student.email,
          student_name: student.name,
          is_active: true,
          assigned_at: now,
          removed_at: null,
        });
      }
    }

    // Deactivate removed students (NEVER delete or overwrite historical assignment records)
    for (const active of activeAssignments) {
      const email = normalizeTeacherEmail(active.studentEmail);
      if (!desiredEmails.has(email)) {
        idsToDeactivate.push(active.id);
      }
    }

    if (toInsert.length > 0) {
      const { error: insertErr } = await admin
        .from("teacher_student_assignments")
        .insert(toInsert);
      if (insertErr) {
        return NextResponse.json(
          { error: `Failed to assign students: ${insertErr.message}` },
          { status: 500 }
        );
      }
    }

    if (idsToDeactivate.length > 0) {
      const { error: deactivateErr } = await admin
        .from("teacher_student_assignments")
        .update({ is_active: false, removed_at: now })
        .in("id", idsToDeactivate);
      if (deactivateErr) {
        return NextResponse.json(
          { error: `Failed to deactivate removed assignments: ${deactivateErr.message}` },
          { status: 500 }
        );
      }
    }

    const updatedAssigned = await getTeacherAssignments(teacherId, targetBatchId, true);

    return NextResponse.json({
      success: true,
      assignedStudents: updatedAssigned,
      message: `Updated assigned students for ${teacherRow.name} (${updatedAssigned.length} active).`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update teacher assignments.";
    console.error("[Admin Teacher Assignments] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
