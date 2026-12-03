import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdmin,
  BOOTCAMP_2_ADMIN_EMAILS,
  BOOTCAMP_3_ADMIN_EMAILS,
  SUPER_ADMIN_EMAILS,
} from "@/lib/adminAuth";
import { validateEmail } from "@/lib/emailValidation";
import {
  requireBatchAdmin,
  normalizeTeacherEmail,
  getTeacherAssignments,
} from "@/lib/teacherPortal";

export const runtime = "nodejs";

async function findAuthUserByEmail(
  admin: ReturnType<typeof createSupabaseAdmin>,
  email: string
) {
  let page = 1;
  const perPage = 1000;
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users?.length) break;
    const matched = data.users.find((u) => normalizeTeacherEmail(u.email) === email);
    if (matched) return matched;
    if (data.users.length < perPage) break;
    page += 1;
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await requireBatchAdmin(request, searchParams.get("batchId"));
    if (!auth.ok) return auth.response;

    const { targetBatchId } = auth;
    const admin = createSupabaseAdmin();

    const [teachersRes, assignmentsRes, reportsRes, bookingsRes] = await Promise.all([
      admin
        .from("teachers")
        .select("*")
        .eq("batch_id", targetBatchId)
        .order("created_at", { ascending: false }),
      admin
        .from("teacher_student_assignments")
        .select("*")
        .eq("batch_id", targetBatchId)
        .order("student_name", { ascending: true }),
      admin
        .from("teacher_class_reports")
        .select("id, teacher_id")
        .eq("batch_id", targetBatchId),
      admin
        .from("slot_bookings")
        .select("name, email, phone, grade_class, user_id, created_at")
        .eq("batch_id", targetBatchId)
        .order("name", { ascending: true }),
    ]);

    if (teachersRes.error) {
      return NextResponse.json(
        { error: `Failed to load teachers: ${teachersRes.error.message}` },
        { status: 500 }
      );
    }

    const activeAssignmentsByTeacher = new Map<
      string,
      Array<{
        id: string;
        studentUserId: string | null;
        studentEmail: string;
        studentName: string;
        assignedAt: string;
      }>
    >();

    (assignmentsRes.data || []).forEach((a) => {
      if (!a.is_active) return;
      const list = activeAssignmentsByTeacher.get(a.teacher_id) || [];
      list.push({
        id: a.id,
        studentUserId: a.student_user_id || null,
        studentEmail: a.student_email,
        studentName: a.student_name,
        assignedAt: a.assigned_at,
      });
      activeAssignmentsByTeacher.set(a.teacher_id, list);
    });

    const reportCounts = new Map<string, number>();
    (reportsRes.data || []).forEach((r) => {
      reportCounts.set(r.teacher_id, (reportCounts.get(r.teacher_id) || 0) + 1);
    });

    const teachers = (teachersRes.data || []).map((t) => ({
      id: t.id,
      userId: t.user_id,
      batchId: t.batch_id,
      name: t.name,
      email: t.email,
      isActive: Boolean(t.is_active),
      createdByAdminEmail: t.created_by_admin_email,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      assignedStudents: activeAssignmentsByTeacher.get(t.id) || [],
      reportCount: reportCounts.get(t.id) || 0,
    }));

    // Deduplicate existing batch students by normalized email
    const studentMap = new Map<
      string,
      { userId: string | null; email: string; name: string; gradeClass: string }
    >();
    (bookingsRes.data || []).forEach((b) => {
      const email = normalizeTeacherEmail(b.email);
      if (!email) return;
      if (!studentMap.has(email)) {
        studentMap.set(email, {
          userId: b.user_id || null,
          email,
          name: b.name || email,
          gradeClass: b.grade_class || "",
        });
      }
    });

    const response = NextResponse.json({
      teachers,
      batchStudents: Array.from(studentMap.values()),
      batchId: targetBatchId,
    });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load teachers.";
    console.error("[Admin Teachers GET] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const auth = await requireBatchAdmin(request, body.batchId);
    if (!auth.ok) return auth.response;

    const { adminProfile, targetBatchId } = auth;
    const admin = createSupabaseAdmin();
    const action = typeof body.action === "string" ? body.action.trim().toUpperCase() : "CREATE_TEACHER";

    if (action === "CREATE_TEACHER") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const email = normalizeTeacherEmail(body.email);
      const password = typeof body.password === "string" ? body.password : "";
      const linkExisting = body.linkExisting === true;

      if (!name || name.length < 2) {
        return NextResponse.json(
          { error: "Teacher full name must be at least 2 characters." },
          { status: 400 }
        );
      }

      const emailValidation = validateEmail(email);
      if (!email || emailValidation.error) {
        return NextResponse.json(
          { error: emailValidation.error || "Please enter a valid teacher email address." },
          { status: 400 }
        );
      }

      // 1. Check if this email already belongs to a Teacher (active or inactive, any batch)
      const { data: existingTeacherByEmail } = await admin
        .from("teachers")
        .select("id")
        .eq("email", email)
        .maybeSingle();

      if (existingTeacherByEmail) {
        return NextResponse.json({ error: "Teacher already exists" }, { status: 409 });
      }

      // 2. Check if an Auth account already exists for this email (paginated)
      const matchedAuthUser = await findAuthUserByEmail(admin, email);

      // 3. Enforce role compatibility across Admin & Student accounts
      const isStaticAdminEmail =
        BOOTCAMP_2_ADMIN_EMAILS.includes(email) ||
        BOOTCAMP_3_ADMIN_EMAILS.includes(email) ||
        SUPER_ADMIN_EMAILS.includes(email);

      if (isStaticAdminEmail) {
        return NextResponse.json(
          {
            error: `Email "${email}" belongs to an administrator account and cannot be linked as a teacher.`,
          },
          { status: 409 }
        );
      }

      if (matchedAuthUser) {
        const [teacherByUserRes, adminRowRes, studentByUserRes, studentByEmailRes] =
          await Promise.all([
            admin
              .from("teachers")
              .select("id")
              .eq("user_id", matchedAuthUser.id)
              .maybeSingle(),
            admin
              .from("admins")
              .select("id")
              .eq("user_id", matchedAuthUser.id)
              .maybeSingle(),
            admin
              .from("slot_bookings")
              .select("email")
              .eq("user_id", matchedAuthUser.id)
              .limit(1)
              .maybeSingle(),
            admin
              .from("slot_bookings")
              .select("email")
              .eq("email", email)
              .limit(1)
              .maybeSingle(),
          ]);

        if (teacherByUserRes.data) {
          return NextResponse.json({ error: "Teacher already exists" }, { status: 409 });
        }

        if (adminRowRes.data) {
          return NextResponse.json(
            {
              error: `Email "${email}" belongs to an administrator account and cannot be linked as a teacher.`,
            },
            { status: 409 }
          );
        }

        const isExplicitStudentMeta = matchedAuthUser.user_metadata?.role === "student";
        if (studentByUserRes.data || studentByEmailRes.data || isExplicitStudentMeta) {
          return NextResponse.json(
            {
              error: `Email "${email}" belongs to an existing student account and cannot be converted into a teacher.`,
            },
            { status: 409 }
          );
        }

        // Existing Auth user is role-compatible; require explicit link confirmation so credentials are never overwritten
        if (!linkExisting) {
          return NextResponse.json(
            {
              error: `An account with email "${email}" already exists. Confirm to link this existing user to a teacher profile without modifying their password.`,
              canLinkExisting: true,
              existingAuthUser: {
                email,
                existingName:
                  (matchedAuthUser.user_metadata?.full_name as string) ||
                  (matchedAuthUser.user_metadata?.name as string) ||
                  email,
              },
            },
            { status: 409 }
          );
        }

        // Link existing Auth user to new teacher profile WITHOUT modifying password/credentials
        const { data: linkedTeacher, error: linkErr } = await admin
          .from("teachers")
          .insert([
            {
              user_id: matchedAuthUser.id,
              batch_id: targetBatchId,
              name,
              email,
              is_active: true,
              created_by_admin_email: adminProfile.email,
            },
          ])
          .select("*")
          .single();

        if (linkErr || !linkedTeacher) {
          if (linkErr?.code === "23505") {
            return NextResponse.json({ error: "Teacher already exists" }, { status: 409 });
          }
          return NextResponse.json(
            { error: linkErr?.message || "Failed to link existing user to teacher profile." },
            { status: 500 }
          );
        }

        return NextResponse.json({
          success: true,
          linkedExisting: true,
          teacher: {
            id: linkedTeacher.id,
            userId: linkedTeacher.user_id,
            batchId: linkedTeacher.batch_id,
            name: linkedTeacher.name,
            email: linkedTeacher.email,
            isActive: Boolean(linkedTeacher.is_active),
            createdAt: linkedTeacher.created_at,
            updatedAt: linkedTeacher.updated_at,
            assignedStudents: [],
            reportCount: 0,
          },
          message: `Existing account "${email}" linked to teacher profile "${name}" without altering existing credentials.`,
        });
      }

      // Check slot_bookings by email even if no Auth user matched
      const { data: existingStudentBooking } = await admin
        .from("slot_bookings")
        .select("email")
        .eq("email", email)
        .limit(1)
        .maybeSingle();

      if (existingStudentBooking) {
        return NextResponse.json(
          {
            error: `Email "${email}" belongs to an existing student enrollment and cannot be used for a teacher.`,
          },
          { status: 409 }
        );
      }

      // Brand-new email: password is required to create Auth account + teacher profile
      if (!password || password.length < 6) {
        return NextResponse.json(
          { error: "Initial teacher password must be at least 6 characters." },
          { status: 400 }
        );
      }

      const { data: createdAuth, error: createAuthErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: name,
          name,
          role: "teacher",
        },
      });

      if (createAuthErr || !createdAuth.user) {
        return NextResponse.json(
          { error: createAuthErr?.message || "Failed to create teacher login account." },
          { status: 400 }
        );
      }

      const { data: insertedTeacher, error: insertErr } = await admin
        .from("teachers")
        .insert([
          {
            user_id: createdAuth.user.id,
            batch_id: targetBatchId,
            name,
            email,
            is_active: true,
            created_by_admin_email: adminProfile.email,
          },
        ])
        .select("*")
        .single();

      if (insertErr || !insertedTeacher) {
        // Roll back created auth user on DB insert failure
        await admin.auth.admin.deleteUser(createdAuth.user.id).catch(() => {});
        return NextResponse.json(
          { error: insertErr?.message || "Failed to save teacher profile." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        linkedExisting: false,
        teacher: {
          id: insertedTeacher.id,
          userId: insertedTeacher.user_id,
          batchId: insertedTeacher.batch_id,
          name: insertedTeacher.name,
          email: insertedTeacher.email,
          isActive: Boolean(insertedTeacher.is_active),
          createdAt: insertedTeacher.created_at,
          updatedAt: insertedTeacher.updated_at,
          assignedStudents: [],
          reportCount: 0,
        },
        message: `Teacher "${name}" created successfully.`,
      });
    }

    const teacherId = typeof body.teacherId === "string" ? body.teacherId.trim() : "";
    if (!teacherId) {
      return NextResponse.json({ error: "teacherId is required." }, { status: 400 });
    }

    const { data: teacherRow, error: teacherErr } = await admin
      .from("teachers")
      .select("*")
      .eq("id", teacherId)
      .eq("batch_id", targetBatchId)
      .maybeSingle();

    if (teacherErr || !teacherRow) {
      return NextResponse.json(
        { error: "Teacher not found in your assigned cohort." },
        { status: 404 }
      );
    }

    if (action === "UPDATE_TEACHER") {
      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (typeof body.name === "string" && body.name.trim().length >= 2) {
        updates.name = body.name.trim();
      }
      if (typeof body.isActive === "boolean") {
        updates.is_active = body.isActive;
      }

      const { data: updated, error: updateErr } = await admin
        .from("teachers")
        .update(updates)
        .eq("id", teacherId)
        .eq("batch_id", targetBatchId)
        .select("*")
        .single();

      if (updateErr || !updated) {
        return NextResponse.json(
          { error: updateErr?.message || "Failed to update teacher profile." },
          { status: 500 }
        );
      }

      if (updates.name) {
        await admin.auth.admin
          .updateUserById(teacherRow.user_id, {
            user_metadata: { full_name: updates.name, name: updates.name, role: "teacher" },
          })
          .catch(() => {});
      }

      const assignedStudents = await getTeacherAssignments(teacherId, targetBatchId, true);

      return NextResponse.json({
        success: true,
        teacher: {
          id: updated.id,
          userId: updated.user_id,
          batchId: updated.batch_id,
          name: updated.name,
          email: updated.email,
          isActive: Boolean(updated.is_active),
          createdAt: updated.created_at,
          updatedAt: updated.updated_at,
          assignedStudents,
        },
        message: `Teacher profile "${updated.name}" updated.`,
      });
    }

    if (action === "RESET_PASSWORD") {
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
      if (!newPassword || newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }

      const { error: resetErr } = await admin.auth.admin.updateUserById(teacherRow.user_id, {
        password: newPassword,
        email_confirm: true,
      });

      if (resetErr) {
        return NextResponse.json(
          { error: `Failed to reset teacher password: ${resetErr.message}` },
          { status: 500 }
        );
      }

      await admin
        .from("teachers")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", teacherId);

      return NextResponse.json({
        success: true,
        message: `Password updated for teacher "${teacherRow.name}".`,
      });
    }

    return NextResponse.json({ error: "Unsupported teacher action." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to process teacher request.";
    console.error("[Admin Teachers POST] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
