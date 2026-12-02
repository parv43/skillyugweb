"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import {
  Users,
  ClipboardCheck,
  History,
  LogOut,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Edit,
  Calendar,
  BookOpen,
  ShieldCheck,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Check,
  Clock,
} from "lucide-react";
import type {
  TeacherProfile,
  TeacherAssignment,
  TeacherClassReport,
} from "@/lib/teacherPortal";
import {
  ASSESSMENT_QUESTIONS,
  RATING_SCALE,
  createEmptyRatings,
  hasAllRatingsValid,
  getRatingLabel,
  type AssessmentRatings,
} from "@/lib/teacherAssessment";

interface DraftEntry extends AssessmentRatings {
  studentEmail: string;
  studentName: string;
  attendanceStatus: "present" | "absent";
  performanceNote: string;
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatClassDate(dateStr?: string | null) {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function TeacherPortalInner() {
  const searchParams = useSearchParams();
  const previewTeacherId = searchParams.get("previewTeacherId")?.trim() || null;

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [hasSession, setHasSession] = useState(false);

  // Login form state (dedicated teacher sign-in only)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Portal payload
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [previewAdminName, setPreviewAdminName] = useState<string | null>(null);
  const [assignedStudents, setAssignedStudents] = useState<TeacherAssignment[]>([]);
  const [reports, setReports] = useState<TeacherClassReport[]>([]);
  const [portalError, setPortalError] = useState<string | null>(null);

  // Tabs & Editing state
  const [activeTab, setActiveTab] = useState<"submit" | "reports">("submit");
  const [editingReportId, setEditingReportId] = useState<string | null>(null);

  // Class Report Form state
  const [classDate, setClassDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [classNumber, setClassNumber] = useState<string>("1");
  const [lectureTitle, setLectureTitle] = useState("");
  const [lectureDescription, setLectureDescription] = useState("");
  const [draftEntries, setDraftEntries] = useState<DraftEntry[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Expandable history/details in Previous Reports
  const [expandedReportIds, setExpandedReportIds] = useState<Record<string, boolean>>({});
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  const initNewReportDraft = useCallback(
    (studentsList: TeacherAssignment[], existingReports: TeacherClassReport[]) => {
      const nextNum =
        existingReports.length > 0
          ? Math.max(...existingReports.map((r) => r.classNumber)) + 1
          : 1;
      setEditingReportId(null);
      setClassDate(new Date().toISOString().split("T")[0]);
      setClassNumber(String(nextNum));
      setLectureTitle("");
      setLectureDescription("");
      setDraftEntries(
        studentsList.map((s) => ({
          studentEmail: s.studentEmail,
          studentName: s.studentName,
          attendanceStatus: "present",
          ...createEmptyRatings(),
          performanceNote: "",
        }))
      );
    },
    []
  );

  const loadPortalData = useCallback(async () => {
    setCheckingAuth(true);
    setPortalError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setHasSession(false);
        setTeacher(null);
        setCheckingAuth(false);
        return;
      }

      setHasSession(true);
      const url = previewTeacherId
        ? `/api/teacher/me?previewTeacherId=${encodeURIComponent(previewTeacherId)}`
        : "/api/teacher/me";

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Cache-Control": "no-cache",
        },
        cache: "no-store",
      });

      const data = await res.json();
      if (!res.ok) {
        setPortalError(data.error || "Access denied to Teacher Portal.");
        setTeacher(null);
        setCheckingAuth(false);
        return;
      }

      const loadedStudents: TeacherAssignment[] = data.assignedStudents || [];
      const loadedReports: TeacherClassReport[] = data.reports || [];

      setTeacher(data.teacher);
      setReadOnly(Boolean(data.readOnly));
      setPreviewAdminName(data.previewAdminName || null);
      setAssignedStudents(loadedStudents);
      setReports(loadedReports);
      initNewReportDraft(loadedStudents, loadedReports);
    } catch (err: unknown) {
      setPortalError(err instanceof Error ? err.message : "Failed to load Teacher Portal.");
    } finally {
      setCheckingAuth(false);
    }
  }, [previewTeacherId, initNewReportDraft]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const email = loginEmail.trim().toLowerCase();
    if (!email || !loginPassword) {
      setLoginError("Please enter both email and password.");
      return;
    }

    setIsLoggingIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: loginPassword,
      });

      if (error) {
        setLoginError("Invalid teacher email or password.");
        setIsLoggingIn(false);
        return;
      }

      setLoginPassword("");
      await loadPortalData();
    } catch {
      setLoginError("Unable to sign in right now. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setHasSession(false);
    setTeacher(null);
    setPortalError(null);
    setSubmitStatus(null);
  };

  const handleStartEditReport = (report: TeacherClassReport) => {
    if (readOnly) return;
    setEditingReportId(report.id);
    setClassDate(report.classDate);
    setClassNumber(String(report.classNumber));
    setLectureTitle(report.lectureTitle);
    setLectureDescription(report.lectureDescription || "");
    setDraftEntries(
      report.entries.map((e) => {
        const isAbsent = e.attendanceStatus === "absent";
        return {
          studentEmail: e.studentEmail,
          studentName: e.studentName,
          attendanceStatus: e.attendanceStatus,
          conceptUnderstanding: isAbsent ? null : (e.conceptUnderstanding ?? null),
          activeParticipation: isAbsent ? null : (e.activeParticipation ?? null),
          taskCompletion: isAbsent ? null : (e.taskCompletion ?? null),
          learningProgress: isAbsent ? null : (e.learningProgress ?? null),
          overallSatisfaction: isAbsent ? null : (e.overallSatisfaction ?? null),
          performanceNote: e.performanceNote || "",
        };
      })
    );
    setSubmitStatus(null);
    setActiveTab("submit");
  };

  const handleCancelEdit = () => {
    initNewReportDraft(assignedStudents, reports);
    setSubmitStatus(null);
  };

  const handleUpdateDraftEntry = (
    studentEmail: string,
    patch: Partial<Omit<DraftEntry, "studentEmail" | "studentName">>
  ) => {
    setDraftEntries((prev) =>
      prev.map((item) => {
        if (item.studentEmail !== studentEmail) return item;
        if (patch.attendanceStatus === "absent") {
          return {
            ...item,
            ...patch,
            attendanceStatus: "absent",
            ...createEmptyRatings(),
          };
        }
        return { ...item, ...patch };
      })
    );
  };

  const handleMarkAllPresent = () => {
    setDraftEntries((prev) =>
      prev.map((item) => ({ ...item, attendanceStatus: "present" }))
    );
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSubmitStatus(null);

    const parsedNum = Number(classNumber);
    if (!Number.isInteger(parsedNum) || parsedNum < 1) {
      setSubmitStatus({
        type: "error",
        message: "Class number must be a whole number (1 or higher).",
      });
      return;
    }

    if (!lectureTitle.trim()) {
      setSubmitStatus({
        type: "error",
        message: "Please enter a lecture title.",
      });
      return;
    }

    for (const entry of draftEntries) {
      if (entry.attendanceStatus === "present" && !hasAllRatingsValid(entry)) {
        setSubmitStatus({
          type: "error",
          message: `Please select all 5 assessment ratings (0–5) for ${entry.studentName}.`,
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;

      const isEdit = Boolean(editingReportId);
      const res = await fetch("/api/teacher/reports", {
        method: isEdit ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...(isEdit ? { reportId: editingReportId } : {}),
          classDate,
          classNumber: parsedNum,
          lectureTitle: lectureTitle.trim(),
          lectureDescription: lectureDescription.trim(),
          entries: draftEntries,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Failed to save class report.");
      }

      const savedReport: TeacherClassReport | null = resData.report || null;
      let updatedReportsList = reports;
      if (savedReport) {
        if (isEdit) {
          updatedReportsList = reports.map((r) =>
            r.id === savedReport.id ? savedReport : r
          );
        } else {
          updatedReportsList = [savedReport, ...reports];
        }
        setReports(updatedReportsList);
      } else {
        await loadPortalData();
      }

      setSubmitStatus({
        type: "success",
        message: resData.message || "Class report saved successfully.",
      });
      initNewReportDraft(assignedStudents, updatedReportsList);
    } catch (err: unknown) {
      setSubmitStatus({
        type: "error",
        message: err instanceof Error ? err.message : "Error submitting report.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-[#020617] flex flex-col items-center justify-center p-6">
        <Loader2 className="w-9 h-9 text-[#0060aa] dark:text-[#ff9d3b] animate-spin mb-3" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Loading Teacher Portal...
        </p>
      </div>
    );
  }

  // Dedicated Teacher Login Screen (no forgot-password, no signup, no role selection)
  if (!hasSession) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-[#020617] flex items-center justify-center px-6 py-12 font-sans">
        <div className="w-full max-w-md bg-white/90 dark:bg-[#0a0f1c]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 rounded-3xl p-8 shadow-xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0060aa] to-[#ff8b12] text-white font-black text-base shadow-sm">
              SY
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                Teacher Portal
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign in with your administrator-issued credentials
              </p>
            </div>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleTeacherLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Teacher Email
              </label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="teacher@example.com"
                required
                className="w-full px-4 py-3 text-sm rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showLoginPassword ? "text" : "password"}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full px-4 py-3 pr-11 text-sm rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showLoginPassword ? "Hide password" : "Show password"}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0060aa] to-[#ff8b12] hover:from-[#005291] hover:to-[#e0770b] text-white text-xs font-bold uppercase tracking-widest shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In to Teacher Portal
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
            Credentials and password resets are managed exclusively by your SKILLYUG Administrator.
          </p>
        </div>
      </div>
    );
  }

  // Authenticated non-teacher or invalid preview error screen
  if (portalError || !teacher) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-[#020617] flex items-center justify-center px-6 py-12 font-sans">
        <div className="max-w-md w-full bg-white/90 dark:bg-[#0a0f1c]/90 border border-rose-200 dark:border-rose-900/40 rounded-3xl p-8 text-center shadow-lg space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-500">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            Teacher Access Restricted
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {portalError || "Your account does not have active Teacher Portal access."}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {previewTeacherId ? (
              <Link
                href="/admin"
                className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
              >
                Back to Admin Console
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const presentDraftCount = draftEntries.filter((e) => e.attendanceStatus === "present").length;
  const absentDraftCount = draftEntries.length - presentDraftCount;

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#020617] text-slate-900 dark:text-slate-100 pb-20 font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-white/10 bg-white/85 dark:bg-[#0a0f1c]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0060aa] to-[#ff8b12] text-white shadow-sm font-black text-sm">
              SY
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight leading-none text-slate-900 dark:text-white">
                Teacher Portal
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#0060aa] dark:text-[#ff9d3b]">
                {teacher.batchName || "Skillyug Cohort"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-900 dark:text-white">{teacher.name}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">{teacher.email}</p>
            </div>
            {readOnly ? (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-sm hover:opacity-90 transition-opacity"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Admin
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-8 space-y-6">
        {/* Read-Only Admin Preview Banner */}
        {readOnly && (
          <div className="p-4 rounded-2xl border border-amber-300/60 dark:border-amber-700/40 bg-amber-50/90 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Preview Mode — Read Only ({previewAdminName || "Admin"}) • Viewing{" "}
                <span className="underline">{teacher.name}</span>&apos;s Teacher Portal.
                Submitting, editing, or deleting reports is disabled.
              </span>
            </div>
          </div>
        )}

        {/* Quick Stats Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Assigned Students
            </span>
            <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
              {assignedStudents.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Active students assigned by Admin
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Submitted Reports
            </span>
            <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
              {reports.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Recorded classes for this cohort
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Latest Class
            </span>
            <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
              {reports.length > 0 ? `Class #${reports[0].classNumber}` : "—"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {reports.length > 0 ? formatClassDate(reports[0].classDate) : "No classes submitted yet"}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-2 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("submit")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "submit"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            {editingReportId ? `Editing Class #${classNumber}` : "Submit Class Report"}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("reports")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "reports"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            <History className="w-4 h-4" />
            Previous Reports ({reports.length})
          </button>
        </div>

        {/* Submit / Edit Class Report Form */}
        {activeTab === "submit" && (
          <form onSubmit={handleSubmitReport} className="space-y-6">
            {submitStatus && (
              <div
                className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-2.5 ${
                  submitStatus.type === "success"
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300"
                }`}
              >
                {submitStatus.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{submitStatus.message}</span>
              </div>
            )}

            {/* Class Details Card */}
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 backdrop-blur-md p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#0060aa] dark:text-[#ff9d3b]" />
                  <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                    {editingReportId ? `Edit Class Report (#${classNumber})` : "Daily Class Report"}
                  </h2>
                </div>
                {editingReportId && !readOnly && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Class Date
                  </label>
                  <input
                    type="date"
                    value={classDate}
                    disabled={readOnly}
                    onChange={(e) => setClassDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Class Number
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={classNumber}
                    disabled={readOnly}
                    onChange={(e) => setClassNumber(e.target.value)}
                    placeholder="e.g. 1"
                    required
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lecture Title
                  </label>
                  <input
                    type="text"
                    value={lectureTitle}
                    disabled={readOnly}
                    onChange={(e) => setLectureTitle(e.target.value)}
                    placeholder="e.g. Prompt Engineering & AI Workflows"
                    required
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Lecture Description
                </label>
                <textarea
                  rows={2}
                  value={lectureDescription}
                  disabled={readOnly}
                  onChange={(e) => setLectureDescription(e.target.value)}
                  placeholder="Brief summary of topics covered and class activities..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white resize-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* Assigned Students Attendance & Performance */}
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 backdrop-blur-md overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#0060aa]" />
                      Attendance &amp; Performance Assessment ({draftEntries.length} Students)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Present: <span className="font-bold text-emerald-600">{presentDraftCount}</span> • Absent:{" "}
                      <span className="font-bold text-rose-600">{absentDraftCount}</span>
                    </p>
                  </div>

                  {!readOnly && draftEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllPresent}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Mark All Present
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/[0.03] px-3 py-1.5 rounded-xl border border-slate-200/60 dark:border-white/10">
                  <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Scale:
                  </span>
                  {RATING_SCALE.map((scale) => (
                    <span key={scale.value}>
                      <strong className="text-slate-700 dark:text-slate-200">{scale.value}</strong> – {scale.label}
                    </span>
                  ))}
                </div>
              </div>

              {draftEntries.length === 0 ? (
                <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
                  No students are assigned to your profile yet. Please ask an administrator to assign students.
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {draftEntries.map((entry, idx) => {
                    const isPresent = entry.attendanceStatus === "present";
                    return (
                      <div key={entry.studentEmail} className="px-6 py-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {idx + 1}. {entry.studentName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {entry.studentEmail}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() =>
                                handleUpdateDraftEntry(entry.studentEmail, {
                                  attendanceStatus: "present",
                                })
                              }
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${
                                isPresent
                                  ? "bg-emerald-600 text-white shadow-sm"
                                  : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                              }`}
                            >
                              Present
                            </button>
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() =>
                                handleUpdateDraftEntry(entry.studentEmail, {
                                  attendanceStatus: "absent",
                                })
                              }
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${
                                !isPresent
                                  ? "bg-rose-600 text-white shadow-sm"
                                  : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                              }`}
                            >
                              Absent
                            </button>
                          </div>
                        </div>

                        {isPresent ? (
                          <div className="rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] divide-y divide-slate-200/60 dark:divide-white/5">
                            {ASSESSMENT_QUESTIONS.map((q, qIdx) => {
                              const selectedVal = entry[q.key];
                              return (
                                <div
                                  key={q.key}
                                  className="px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                      {qIdx + 1}. {q.label}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                                      {q.question}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    {RATING_SCALE.map((scale) => {
                                      const active = selectedVal === scale.value;
                                      return (
                                        <button
                                          key={scale.value}
                                          type="button"
                                          disabled={readOnly}
                                          title={`${scale.value} – ${scale.label}`}
                                          onClick={() =>
                                            handleUpdateDraftEntry(entry.studentEmail, {
                                              [q.key]: scale.value,
                                            })
                                          }
                                          className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-default border ${
                                            active
                                              ? "bg-[#0060aa] text-white border-[#0060aa] ring-2 ring-[#0060aa]/25 shadow-sm"
                                              : "bg-white dark:bg-[#0a0f1c] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0060aa]/50 hover:text-[#0060aa]"
                                          }`}
                                        >
                                          {scale.value}
                                        </button>
                                      );
                                    })}
                                    <span className="ml-1.5 w-28 text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                      {selectedVal !== null && selectedVal !== undefined
                                        ? getRatingLabel(selectedVal)
                                        : "Select 0–5"}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] italic text-rose-600 dark:text-rose-400">
                            Marked Absent — assessment ratings left blank.
                          </p>
                        )}

                        <input
                          type="text"
                          disabled={readOnly}
                          value={entry.performanceNote}
                          onChange={(e) =>
                            handleUpdateDraftEntry(entry.studentEmail, {
                              performanceNote: e.target.value,
                            })
                          }
                          placeholder="Optional teacher observation / comment..."
                          maxLength={500}
                          className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white disabled:opacity-60"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {draftEntries.length > 0 && (
                <div className="px-6 py-4 bg-slate-50/60 dark:bg-white/[0.02] border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  {readOnly ? (
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      Preview Mode — Read Only: Report submission is disabled.
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      All 5 ratings (0–5) are required for students marked Present.
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={readOnly || isSubmitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#0060aa] to-[#ff8b12] hover:from-[#005291] hover:to-[#e0770b] text-white text-xs font-bold uppercase tracking-widest shadow-md transition-opacity disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    {editingReportId ? "Save Report Changes" : "Submit Class Report"}
                  </button>
                </div>
              )}
            </div>
          </form>
        )}

        {/* Previous Reports Tab */}
        {activeTab === "reports" && (
          <div className="space-y-4">
            {reports.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                No class reports have been submitted yet.
              </div>
            ) : (
              reports.map((report) => {
                const isExpanded = Boolean(expandedReportIds[report.id]);
                const isHistoryOpen = Boolean(expandedHistoryIds[report.id]);
                const wasEdited =
                  report.editHistory.length > 0 || report.updatedAt !== report.submittedAt;

                return (
                  <div
                    key={report.id}
                    className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 backdrop-blur-md p-6 shadow-sm space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-[#0060aa] dark:text-blue-400">
                            Class #{report.classNumber}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatClassDate(report.classDate)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            {report.presentCount} / {report.totalAssignedStudents} Present
                          </span>
                          {report.absentCount > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400">
                              {report.absentCount} Absent
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-black text-slate-900 dark:text-white">
                          {report.lectureTitle}
                        </h3>
                        {report.lectureDescription && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {report.lectureDescription}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Submitted: {formatDateTime(report.submittedAt)}
                          </span>
                          {wasEdited && (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                              Last Edited: {formatDateTime(report.updatedAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReportIds((prev) => ({
                              ...prev,
                              [report.id]: !prev[report.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              Hide Attendance <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              View Attendance ({report.entries.length}) <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>

                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => handleStartEditReport(report)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            Edit Report
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-4">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                                <th className="py-2.5 px-3">Student</th>
                                <th className="py-2.5 px-3">Attendance</th>
                                <th className="py-2.5 px-3">Ratings (0–5)</th>
                                <th className="py-2.5 px-3">Observation</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                              {report.entries.map((entry) => (
                                <tr key={entry.id}>
                                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                                    {entry.studentName}
                                    <span className="block text-[10px] font-normal text-slate-400">
                                      {entry.studentEmail}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                        entry.attendanceStatus === "present"
                                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                          : "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                                      }`}
                                    >
                                      {entry.attendanceStatus}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {entry.attendanceStatus === "absent" ? (
                                      <span className="text-[11px] italic text-slate-400">
                                        Blank (Absent)
                                      </span>
                                    ) : hasAllRatingsValid(entry) ? (
                                      <div className="flex flex-wrap gap-1">
                                        {ASSESSMENT_QUESTIONS.map((q) => (
                                          <span
                                            key={q.key}
                                            title={`${q.label}: ${entry[q.key]}/5 (${getRatingLabel(entry[q.key])})`}
                                            className="px-2 py-0.5 rounded-md bg-blue-500/10 text-[#0060aa] dark:text-blue-300 text-[10px] font-bold"
                                          >
                                            {q.shortLabel}: {entry[q.key]}/5
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-[11px] italic text-slate-400">
                                        Legacy entry
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                                    {entry.performanceNote || "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {report.editHistory.length > 0 && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHistoryIds((prev) => ({
                                  ...prev,
                                  [report.id]: !prev[report.id],
                                }))
                              }
                              className="text-xs font-bold text-[#0060aa] dark:text-[#ff9d3b] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                              {isHistoryOpen
                                ? "Hide Edit History"
                                : `View Edit History (${report.editHistory.length})`}
                            </button>

                            {isHistoryOpen && (
                              <div className="mt-2 space-y-2">
                                {report.editHistory.map((h) => (
                                  <div
                                    key={h.id}
                                    className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10 text-[11px] space-y-1"
                                  >
                                    <div className="flex flex-wrap justify-between gap-2 font-bold text-slate-700 dark:text-slate-300">
                                      <span>
                                        Edited by {h.editedByName} ({h.editedByEmail})
                                      </span>
                                      <span>{formatDateTime(h.editedAt)}</span>
                                    </div>
                                    <p className="text-slate-500 dark:text-slate-400">
                                      Previous: Class #{h.previousSnapshot.classNumber} •{" "}
                                      {h.previousSnapshot.lectureTitle} ({h.previousSnapshot.presentCount}/
                                      {h.previousSnapshot.totalAssignedStudents} present)
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function TeacherPortalClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] dark:bg-[#020617] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#0060aa] dark:text-[#ff9d3b] animate-spin" />
        </div>
      }
    >
      <TeacherPortalInner />
    </Suspense>
  );
}
