import { NextRequest, NextResponse } from "next/server";
import {
  requireBatchAdmin,
  fetchTeacherReportsWithDetails,
  extractStudentPerformanceHistory,
  normalizeTeacherEmail,
} from "@/lib/teacherPortal";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await requireBatchAdmin(request, searchParams.get("batchId"));
    if (!auth.ok) return auth.response;

    const { targetBatchId } = auth;
    const teacherId = searchParams.get("teacherId")?.trim() || undefined;
    const studentEmail = searchParams.get("studentEmail")?.trim() || undefined;
    const date = searchParams.get("date")?.trim() || undefined;

    const reports = await fetchTeacherReportsWithDetails({
      batchId: targetBatchId,
      teacherId,
      studentEmail,
      date,
    });

    const studentHistory = studentEmail
      ? extractStudentPerformanceHistory(reports, normalizeTeacherEmail(studentEmail))
      : [];

    const response = NextResponse.json({
      reports,
      studentHistory,
      batchId: targetBatchId,
    });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load teacher class reports.";
    console.error("[Admin Teacher Reports GET] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
