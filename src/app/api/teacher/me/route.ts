import { NextRequest, NextResponse } from "next/server";
import { getAdminProfile, verifyAdminBatchScope } from "@/lib/adminAuth";
import {
  getAuthenticatedUserFromRequest,
  getTeacherProfile,
  getTeacherById,
  getTeacherAssignments,
  fetchTeacherReportsWithDetails,
} from "@/lib/teacherPortal";

export const runtime = "nodejs";

/**
 * Returns the authenticated teacher's portal payload, OR an admin read-only preview payload
 * when ?previewTeacherId=<id> is supplied by an authorized admin for that batch.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const previewTeacherId = searchParams.get("previewTeacherId")?.trim() || null;

    let teacher = null;
    let readOnly = false;
    let previewAdminName: string | null = null;

    if (previewTeacherId) {
      const adminProfile = await getAdminProfile(user.id, user.email);
      if (!adminProfile || !adminProfile.isAdmin) {
        return NextResponse.json(
          { error: "Forbidden. Only administrators can preview another teacher's portal." },
          { status: 403 }
        );
      }

      const targetTeacher = await getTeacherById(previewTeacherId);
      if (!targetTeacher) {
        return NextResponse.json({ error: "Teacher profile not found." }, { status: 404 });
      }

      if (!verifyAdminBatchScope(adminProfile, targetTeacher.batchId)) {
        return NextResponse.json(
          { error: "Forbidden. Teacher belongs to another batch." },
          { status: 403 }
        );
      }

      teacher = targetTeacher;
      readOnly = true;
      previewAdminName = adminProfile.adminName;
    } else {
      teacher = await getTeacherProfile(user.id, true);
      if (!teacher) {
        return NextResponse.json(
          { error: "Access denied. This portal is strictly for active SKILLYUG teachers." },
          { status: 403 }
        );
      }
    }

    const [assignedStudents, reports] = await Promise.all([
      getTeacherAssignments(teacher.id, teacher.batchId, true),
      fetchTeacherReportsWithDetails({
        batchId: teacher.batchId,
        teacherId: teacher.id,
      }),
    ]);

    const response = NextResponse.json({
      teacher,
      readOnly,
      previewAdminName,
      assignedStudents,
      reports,
    });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load Teacher Portal.";
    console.error("[Teacher Me GET] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
