"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import {
  UserPlus,
  Users,
  Key,
  ExternalLink,
  ClipboardList,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Check,
  Search,
  Calendar,
  History,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Power,
  Filter,
} from "lucide-react";
import type {
  TeacherClassReport,
  StudentPerformanceItem,
} from "@/lib/teacherPortal";
import {
  ASSESSMENT_QUESTIONS,
  getRatingLabel,
  hasAllRatingsValid,
} from "@/lib/teacherAssessment";

interface AdminTeacherItem {
  id: string;
  userId: string;
  batchId: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  reportCount: number;
  assignedStudents: Array<{
    id: string;
    studentUserId: string | null;
    studentEmail: string;
    studentName: string;
    assignedAt: string;
  }>;
}

interface BatchStudentOption {
  userId: string | null;
  email: string;
  name: string;
  gradeClass: string;
}

interface TeacherManagementTabProps {
  batchId: string;
  batchName: string;
  students: Array<{
    name: string;
    email: string;
    grade_class?: string;
    user_id?: string;
  }>;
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

export default function TeacherManagementTab({
  batchId,
  batchName,
}: TeacherManagementTabProps) {
  const [subTab, setSubTab] = useState<"profiles" | "reports">("profiles");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [teachers, setTeachers] = useState<AdminTeacherItem[]>([]);
  const [batchStudents, setBatchStudents] = useState<BatchStudentOption[]>([]);

  // Reports & Filters
  const [reports, setReports] = useState<TeacherClassReport[]>([]);
  const [studentHistory, setStudentHistory] = useState<StudentPerformanceItem[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [filterTeacherId, setFilterTeacherId] = useState("");
  const [filterStudentEmail, setFilterStudentEmail] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [expandedReportIds, setExpandedReportIds] = useState<Record<string, boolean>>({});
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  // Add / Link Teacher Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [linkCandidate, setLinkCandidate] = useState<{
    email: string;
    existingName: string;
  } | null>(null);

  // Assign Students Modal
  const [assignTeacher, setAssignTeacher] = useState<AdminTeacherItem | null>(null);
  const [selectedStudentEmails, setSelectedStudentEmails] = useState<Set<string>>(new Set());
  const [studentSearch, setStudentSearch] = useState("");
  const [isSavingAssignments, setIsSavingAssignments] = useState(false);

  // Reset Password Modal
  const [resetTeacher, setResetTeacher] = useState<AdminTeacherItem | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [isResettingPwd, setIsResettingPwd] = useState(false);

  const getToken = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token;
  };

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `/api/admin/teachers?batchId=${encodeURIComponent(batchId)}`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "Cache-Control": "no-cache",
          },
          cache: "no-store",
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load teachers.");
      }
      setTeachers(data.teachers || []);
      setBatchStudents(data.batchStudents || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load teacher data.");
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({ batchId });
      if (filterTeacherId) params.set("teacherId", filterTeacherId);
      if (filterStudentEmail) params.set("studentEmail", filterStudentEmail);
      if (filterDate) params.set("date", filterDate);

      const res = await fetch(`/api/admin/teachers/reports?${params.toString()}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Cache-Control": "no-cache",
        },
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setReports(data.reports || []);
        setStudentHistory(data.studentHistory || []);
      }
    } catch {
      // Ignore transient error
    } finally {
      setLoadingReports(false);
    }
  }, [batchId, filterTeacherId, filterStudentEmail, filterDate]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    if (subTab === "reports") {
      loadReports();
    }
  }, [subTab, loadReports]);

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    setIsCreating(true);
    const shouldLinkExisting = Boolean(
      linkCandidate && linkCandidate.email === newEmail.trim().toLowerCase()
    );
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "CREATE_TEACHER",
          batchId,
          name: newName.trim(),
          email: newEmail.trim(),
          ...(shouldLinkExisting
            ? { linkExisting: true }
            : { password: newPassword }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.canLinkExisting && data.existingAuthUser) {
          setLinkCandidate(data.existingAuthUser);
          setCreateError("");
          return;
        }
        throw new Error(data.error || "Failed to create teacher.");
      }

      setTeachers((prev) => [data.teacher, ...prev]);
      setStatusMsg({ type: "success", message: data.message });
      setShowAddModal(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setLinkCandidate(null);
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Error creating teacher.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleOpenAssignModal = (teacher: AdminTeacherItem) => {
    setAssignTeacher(teacher);
    setSelectedStudentEmails(
      new Set(teacher.assignedStudents.map((s) => s.studentEmail.toLowerCase()))
    );
    setStudentSearch("");
  };

  const handleSaveAssignments = async () => {
    if (!assignTeacher) return;
    setIsSavingAssignments(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/teachers/assignments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          batchId,
          teacherId: assignTeacher.id,
          studentEmails: Array.from(selectedStudentEmails),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update student assignments.");

      setTeachers((prev) =>
        prev.map((t) =>
          t.id === assignTeacher.id
            ? { ...t, assignedStudents: data.assignedStudents || [] }
            : t
        )
      );
      setStatusMsg({ type: "success", message: data.message });
      setAssignTeacher(null);
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to assign students.",
      });
    } finally {
      setIsSavingAssignments(false);
    }
  };

  const handleToggleTeacherActive = async (teacher: AdminTeacherItem) => {
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "UPDATE_TEACHER",
          batchId,
          teacherId: teacher.id,
          isActive: !teacher.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update teacher status.");

      setTeachers((prev) =>
        prev.map((t) =>
          t.id === teacher.id ? { ...t, isActive: Boolean(data.teacher.isActive) } : t
        )
      );
      setStatusMsg({ type: "success", message: data.message });
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to update teacher.",
      });
    }
  };

  const handleResetTeacherPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTeacher) return;
    setIsResettingPwd(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "RESET_PASSWORD",
          batchId,
          teacherId: resetTeacher.id,
          newPassword: resetPwd,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset password.");

      setStatusMsg({ type: "success", message: data.message });
      setResetTeacher(null);
      setResetPwd("");
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        message: err instanceof Error ? err.message : "Error resetting password.",
      });
    } finally {
      setIsResettingPwd(false);
    }
  };

  const filteredModalStudents = batchStudents.filter(
    (s) =>
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const selectedStudentMeta = filterStudentEmail
    ? batchStudents.find((s) => s.email === filterStudentEmail)
    : null;

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
            statusMsg.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
              : "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {statusMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {statusMsg.message}
          </span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("profiles")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              subTab === "profiles"
                ? "bg-[#0060aa] text-white shadow-sm"
                : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Teacher Profiles ({teachers.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab("reports")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              subTab === "reports"
                ? "bg-[#0060aa] text-white shadow-sm"
                : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Class Reports & Student History
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddModal(true);
            setCreateError("");
            setLinkCandidate(null);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0060aa] to-[#ff8b12] hover:from-[#005291] hover:to-[#e0770b] text-white text-xs font-bold shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          + Add Teacher
        </button>
      </div>

      {/* Sub-tab 1: Teacher Profiles & Assignments */}
      {subTab === "profiles" && (
        <div className="space-y-4">
          {loading ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#0060aa] mx-auto mb-2" />
              <p className="text-xs text-slate-500">Loading teachers for {batchName}...</p>
            </div>
          ) : teachers.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No teachers created yet for {batchName}. Click &quot;+ Add Teacher&quot; to create a profile.
            </div>
          ) : (
            teachers.map((teacher) => (
              <div
                key={teacher.id}
                className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 backdrop-blur-md p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        {teacher.name}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          teacher.isActive
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400"
                        }`}
                      >
                        {teacher.isActive ? "Active" : "Inactive"}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-[#0060aa] dark:text-blue-400">
                        {teacher.reportCount} Reports
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{teacher.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenAssignModal(teacher)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5 text-[#0060aa]" />
                      Assign Students ({teacher.assignedStudents.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setResetTeacher(teacher);
                        setResetPwd("");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Key className="w-3.5 h-3.5 text-[#ff8b12]" />
                      Reset Password
                    </button>

                    <Link
                      href={`/teacher-portal?previewTeacherId=${encodeURIComponent(teacher.id)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Preview Teacher Portal
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleTeacherActive(teacher)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                      title={teacher.isActive ? "Deactivate teacher" : "Activate teacher"}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {teacher.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>

                {/* Assigned Students Pills */}
                <div className="pt-3 border-t border-slate-100 dark:border-white/5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Assigned Students ({teacher.assignedStudents.length})
                  </p>
                  {teacher.assignedStudents.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No students assigned yet. Click &quot;Assign Students&quot; to select enrolled students.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {teacher.assignedStudents.map((s) => (
                        <span
                          key={s.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10"
                        >
                          {s.studentName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-tab 2: Class Reports & Student History */}
      {subTab === "reports" && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Filter className="w-3.5 h-3.5 text-[#0060aa]" />
              Filter Reports & Individual Performance History
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={filterTeacherId}
                onChange={(e) => setFilterTeacherId(e.target.value)}
                className="px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none text-slate-900 dark:text-white"
              >
                <option value="">All Teachers</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>

              <select
                value={filterStudentEmail}
                onChange={(e) => setFilterStudentEmail(e.target.value)}
                className="px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none text-slate-900 dark:text-white"
              >
                <option value="">All Students</option>
                {batchStudents.map((s) => (
                  <option key={s.email} value={s.email}>
                    {s.name} ({s.email})
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none text-slate-900 dark:text-white"
              />

              <button
                type="button"
                onClick={() => {
                  setFilterTeacherId("");
                  setFilterStudentEmail("");
                  setFilterDate("");
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          </div>

          {/* Individual Student Performance History Card (when a student is selected) */}
          {filterStudentEmail && (
            <div className="rounded-3xl border border-blue-200/80 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-950/15 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#0060aa] dark:text-blue-400">
                    Individual Student Performance History
                  </span>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {selectedStudentMeta?.name || filterStudentEmail}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {filterStudentEmail}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="px-3 py-1 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                    Classes: {studentHistory.length}
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                    Present:{" "}
                    {studentHistory.filter((i) => i.attendanceStatus === "present").length}
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-400">
                    Absent:{" "}
                    {studentHistory.filter((i) => i.attendanceStatus === "absent").length}
                  </span>
                </div>
              </div>

              {studentHistory.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No class report history recorded for this student matching the active filters.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3">Date &amp; Class</th>
                        <th className="py-2.5 px-3">Teacher</th>
                        <th className="py-2.5 px-3">Lecture Title</th>
                        <th className="py-2.5 px-3">Attendance</th>
                        <th className="py-2.5 px-3">Assessment Ratings (0–5)</th>
                        <th className="py-2.5 px-3">Observation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                      {studentHistory.map((item) => (
                        <tr key={item.reportId}>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            Class #{item.classNumber} • {formatClassDate(item.classDate)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {item.teacherName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                            {item.lectureTitle}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                item.attendanceStatus === "present"
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                              }`}
                            >
                              {item.attendanceStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {item.attendanceStatus === "absent" ? (
                              <span className="text-[11px] italic text-slate-400">
                                Blank (Absent)
                              </span>
                            ) : hasAllRatingsValid(item) ? (
                              <div className="flex flex-wrap gap-1">
                                {ASSESSMENT_QUESTIONS.map((q) => (
                                  <span
                                    key={q.key}
                                    title={`${q.label}: ${item[q.key]}/5 (${getRatingLabel(item[q.key])})`}
                                    className="px-2 py-0.5 rounded-md bg-blue-500/10 text-[#0060aa] dark:text-blue-300 text-[10px] font-bold"
                                  >
                                    {q.shortLabel}: {item[q.key]}/5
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
                            {item.performanceNote || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Complete Class Reports List */}
          {loadingReports ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#0060aa] mx-auto mb-2" />
              <p className="text-xs text-slate-500">Loading submitted class reports...</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1c]/80 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No submitted class reports match your filters.
            </div>
          ) : (
            <div className="space-y-4">
              {reports.map((report) => {
                const isExpanded = Boolean(expandedReportIds[report.id]);
                const isHistoryOpen = Boolean(expandedHistoryIds[report.id]);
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
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                            Teacher: {report.teacherName}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatClassDate(report.classDate)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            {report.presentCount} / {report.totalAssignedStudents} Present
                          </span>
                        </div>

                        <h4 className="text-lg font-black text-slate-900 dark:text-white">
                          {report.lectureTitle}
                        </h4>
                        {report.lectureDescription && (
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {report.lectureDescription}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Submitted: {formatDateTime(report.submittedAt)}
                          {report.editHistory.length > 0 &&
                            ` • Edited ${report.editHistory.length}x (Last: ${formatDateTime(
                              report.updatedAt
                            )})`}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReportIds((prev) => ({
                            ...prev,
                            [report.id]: !prev[report.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer shrink-0"
                      >
                        {isExpanded ? (
                          <>
                            Hide Details <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            View Student Notes ({report.entries.length}){" "}
                            <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-4">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                                <th className="py-2 px-3">Student</th>
                                <th className="py-2 px-3">Attendance</th>
                                <th className="py-2 px-3">Assessment Ratings (0–5)</th>
                                <th className="py-2 px-3">Observation</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                              {report.entries.map((entry) => (
                                <tr key={entry.id}>
                                  <td className="py-2 px-3">
                                    <button
                                      type="button"
                                      onClick={() => setFilterStudentEmail(entry.studentEmail)}
                                      className="text-left font-semibold text-[#0060aa] dark:text-blue-400 hover:underline cursor-pointer"
                                      title="View full performance history for this student"
                                    >
                                      {entry.studentName}
                                    </button>
                                    <span className="block text-[10px] text-slate-400">
                                      {entry.studentEmail}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3">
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
                                  <td className="py-2 px-3">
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
                                  <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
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
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ff8b12] hover:underline cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                              {isHistoryOpen
                                ? "Hide Report Edit History"
                                : `View Report Edit History (${report.editHistory.length})`}
                            </button>

                            {isHistoryOpen && (
                              <div className="mt-2 space-y-2">
                                {report.editHistory.map((h) => (
                                  <div
                                    key={h.id}
                                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 text-[11px] space-y-1.5"
                                  >
                                    <div className="flex flex-wrap justify-between gap-2 font-bold text-slate-800 dark:text-slate-200">
                                      <span>
                                        Edited by {h.editedByName} ({h.editedByEmail})
                                      </span>
                                      <span>{formatDateTime(h.editedAt)}</span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-600 dark:text-slate-400">
                                      <div className="p-2 rounded-xl bg-white/70 dark:bg-black/20">
                                        <span className="font-bold block text-slate-500">Previous:</span>
                                        Class #{h.previousSnapshot.classNumber} ({h.previousSnapshot.classDate}) —{" "}
                                        {h.previousSnapshot.lectureTitle} •{" "}
                                        {h.previousSnapshot.presentCount}/
                                        {h.previousSnapshot.totalAssignedStudents} present
                                      </div>
                                      <div className="p-2 rounded-xl bg-white/70 dark:bg-black/20">
                                        <span className="font-bold block text-emerald-600">Updated:</span>
                                        Class #{h.updatedSnapshot.classNumber} ({h.updatedSnapshot.classDate}) —{" "}
                                        {h.updatedSnapshot.lectureTitle} •{" "}
                                        {h.updatedSnapshot.presentCount}/
                                        {h.updatedSnapshot.totalAssignedStudents} present
                                      </div>
                                    </div>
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
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Add / Link Teacher */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0a0f1c] rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {linkCandidate ? "Link Existing User as Teacher" : "Create Teacher Profile"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setLinkCandidate(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTeacher} className="p-6 space-y-4">
              {createError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-600 dark:text-rose-400">
                  {createError}
                </div>
              )}

              {linkCandidate && (
                <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-[#0060aa] dark:text-blue-300 space-y-1">
                  <p className="font-bold">Existing account detected</p>
                  <p>
                    <span className="font-semibold">{linkCandidate.email}</span> ({linkCandidate.existingName}) already exists in Authentication. Linking creates the teacher profile without altering their existing password or credentials.
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Teacher Full Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  required
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Teacher Email Address
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => {
                    setNewEmail(e.target.value);
                    if (linkCandidate) setLinkCandidate(null);
                  }}
                  placeholder="teacher@example.com"
                  required
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white"
                />
              </div>

              {!linkCandidate && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Initial Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPwd ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      minLength={6}
                      required
                      className="w-full px-3.5 py-2.5 pr-10 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                    >
                      {showNewPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setLinkCandidate(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0060aa] to-[#ff8b12] text-white text-xs font-bold shadow-md disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {linkCandidate ? "Link Existing User" : "Create Teacher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign Existing Students */}
      {assignTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0a0f1c] rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Assign Students to {assignTeacher.name}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Removing a student affects future reports only; historical reports stay preserved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 dark:border-white/5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search enrolled students..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {filteredModalStudents.length === 0 ? (
                <p className="text-xs text-center text-slate-500 py-6">
                  No enrolled students match your search.
                </p>
              ) : (
                filteredModalStudents.map((s) => {
                  const checked = selectedStudentEmails.has(s.email);
                  return (
                    <label
                      key={s.email}
                      className={`flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                        checked
                          ? "border-[#0060aa] bg-blue-50/50 dark:bg-blue-950/20"
                          : "border-slate-200/70 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedStudentEmails((prev) => {
                              const next = new Set(prev);
                              if (next.has(s.email)) next.delete(s.email);
                              else next.add(s.email);
                              return next;
                            });
                          }}
                          className="rounded border-slate-300 text-[#0060aa] focus:ring-[#0060aa]"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {s.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {s.email} {s.gradeClass ? `• Class ${s.gradeClass}` : ""}
                          </p>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">
                {selectedStudentEmails.size} selected
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssignTeacher(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingAssignments}
                  onClick={handleSaveAssignments}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0060aa] to-[#ff8b12] text-white text-xs font-bold shadow-md disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isSavingAssignments ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Save Assignments
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reset Teacher Password */}
      {resetTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0a0f1c] rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Reset Password: {resetTeacher.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetTeacher(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetTeacherPassword} className="p-6 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Assign a new password for <span className="font-bold">{resetTeacher.email}</span>.
              </p>

              <div className="relative">
                <input
                  type={showResetPwd ? "text" : "password"}
                  value={resetPwd}
                  onChange={(e) => setResetPwd(e.target.value)}
                  placeholder="Enter new password (min 6 chars)"
                  minLength={6}
                  required
                  className="w-full px-3.5 py-2.5 pr-10 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0060aa] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPwd((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                >
                  {showResetPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTeacher(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResettingPwd}
                  className="px-5 py-2 rounded-xl bg-[#0060aa] hover:bg-[#005291] text-white text-xs font-bold shadow-md disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isResettingPwd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
