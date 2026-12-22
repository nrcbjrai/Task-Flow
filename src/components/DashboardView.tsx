"use client";

import { useMemo } from "react";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Layers,
  ListTodo,
  Globe,
  CheckSquare,
  Calendar,
  Users,
  Sparkles,
} from "lucide-react";
import type { Issue, IssuePriority, IssueStatus, User } from "@/lib/types";
import {
  ALL_STATUSES,
  getQuadrantInfo,
  getValueEffortScore,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
} from "@/lib/types";
import { Avatar } from "./Avatar";
import { PriorityIcon, TypeIcon } from "./IssueIcons";

interface DashboardViewProps {
  issues: Issue[];
  users: User[];
  onSelectIssue: (issue: Issue) => void;
}

export function DashboardView({
  issues,
  users,
  onSelectIssue,
}: DashboardViewProps) {
  const stats = useMemo(() => {
    const today = new Date(new Date().toDateString());
    const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    const total = issues.length;
    const done = issues.filter((i) => i.status === "done").length;
    const active = issues.filter(
      (i) => i.status === "in_progress" || i.status === "review"
    ).length;
    const backlog = issues.filter((i) => i.status === "backlog").length;
    const external = issues.filter((i) => i.source === "public_form").length;

    const overdue = issues.filter(
      (i) =>
        i.status !== "done" &&
        i.due_date &&
        new Date(i.due_date) < today
    );

    const upcoming = issues
      .filter(
        (i) =>
          i.status !== "done" &&
          i.due_date &&
          new Date(i.due_date) >= today &&
          new Date(i.due_date) <= in7Days
      )
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));

    const statusCounts: Record<IssueStatus, number> = {
      backlog: 0,
      todo: 0,
      in_progress: 0,
      review: 0,
      done: 0,
    };
    const priorityCounts: Record<IssuePriority, number> = {
      urgent: 0,
      high: 0,
      medium: 0,
      low: 0,
    };

    let totalSubtasks = 0;
    let doneSubtasks = 0;

    for (const issue of issues) {
      statusCounts[issue.status]++;
      priorityCounts[issue.priority]++;
      totalSubtasks += issue.subtasks.length;
      doneSubtasks += issue.subtasks.filter((s) => s.is_done).length;
    }

    const workload = users.map((u) => {
      const assigned = issues.filter((i) => i.assignee_id === u.id);
      const userDone = assigned.filter((i) => i.status === "done").length;
      const userActive = assigned.filter(
        (i) => i.status === "in_progress" || i.status === "review"
      ).length;
      return {
        user: u,
        total: assigned.length,
        done: userDone,
        active: userActive,
      };
    });

    const unassignedCount = issues.filter((i) => i.assignee_id === null).length;

    const recentExternal = issues
      .filter((i) => i.source === "public_form")
      .slice(0, 5);

    const quickWins = issues
      .filter(
        (i) =>
          !i.is_archived &&
          i.status !== "done" &&
          getQuadrantInfo(i.impact, i.effort)?.label === "Quick Win"
      )
      .sort(
        (a, b) =>
          getValueEffortScore(b.impact, b.effort) -
          getValueEffortScore(a.impact, a.effort)
      )
      .slice(0, 5);

    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
    const subtaskRate =
      totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

    return {
      total,
      done,
      active,
      backlog,
      external,
      overdue,
      upcoming,
      statusCounts,
      priorityCounts,
      totalSubtasks,
      doneSubtasks,
      workload,
      unassignedCount,
      recentExternal,
      quickWins,
      completionRate,
      subtaskRate,
    };
  }, [issues, users]);

  const priorityOrder: IssuePriority[] = ["urgent", "high", "medium", "low"];
  const priorityBarColors: Record<IssuePriority, string> = {
    urgent: "bg-red-500",
    high: "bg-orange-500",
    medium: "bg-amber-400",
    low: "bg-slate-400",
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              งานทั้งหมด (Total)
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            บนบอร์ด {stats.total - stats.backlog} • จากภายนอก {stats.external}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Backlogs
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ListTodo className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-bold text-slate-900">
              {stats.backlog}
            </p>
            <span className="text-xs font-semibold text-indigo-600">
              {stats.total > 0
                ? Math.round((stats.backlog / stats.total) * 100)
                : 0}
              %
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            รอส่งเข้า Kanban Board
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              เสร็จแล้ว (Done)
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-bold text-slate-900">{stats.done}</p>
            <span className="text-xs font-semibold text-emerald-600">
              {stats.completionRate}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${stats.completionRate}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              กำลังดำเนินการ
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {stats.active}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            In Progress {stats.statusCounts.in_progress} • In Review{" "}
            {stats.statusCounts.review}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            stats.overdue.length > 0
              ? "border-red-200 bg-red-50/40"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              เลยกำหนด (Overdue)
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                stats.overdue.length > 0
                  ? "bg-red-100 text-red-600"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p
            className={`mt-3 text-3xl font-bold ${
              stats.overdue.length > 0 ? "text-red-600" : "text-slate-900"
            }`}
          >
            {stats.overdue.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ครบกำหนดใน 7 วันข้างหน้า: {stats.upcoming.length} งาน
          </p>
          {/* Quick Wins Highlight */}
          {stats.quickWins.length > 0 && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-900">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Quick Wins แนะนำให้หยิบทำก่อน ({stats.quickWins.length})
              </h3>
              <div className="space-y-1.5">
                {stats.quickWins.map((issue) => (
                  <button
                    key={issue.id}
                    onClick={() => onSelectIssue(issue)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-left transition hover:border-emerald-400"
                  >
                    <span className="truncate text-xs font-medium text-slate-800">
                      <span className="mr-1.5 font-mono font-semibold text-emerald-700">
                        {issue.issue_key}
                      </span>
                      {issue.title}
                    </span>
                    <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      I:{issue.impact} • E:{issue.effort}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Charts Row: Status + Priority */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status Breakdown */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              สถานะงานทั้งหมด (Status Breakdown)
            </h3>
            <span className="text-xs text-slate-500">
              {stats.total} รายการ
            </span>
          </div>

          {/* Stacked Bar */}
          {stats.total > 0 && (
            <div className="mb-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              {ALL_STATUSES.map((s) => {
                const count = stats.statusCounts[s];
                if (count === 0) return null;
                const pct = (count / stats.total) * 100;
                return (
                  <div
                    key={s}
                    title={`${STATUS_CONFIG[s].label}: ${count}`}
                    className={`${STATUS_CONFIG[s].dot} transition-all`}
                    style={{ width: `${pct}%` }}
                  />
                );
              })}
            </div>
          )}

          <div className="space-y-3">
            {ALL_STATUSES.map((s) => {
              const count = stats.statusCounts[s];
              const pct =
                stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={s} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${STATUS_CONFIG[s].dot}`}
                      />
                      {STATUS_CONFIG[s].label}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {count}{" "}
                      <span className="font-normal text-slate-400">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${STATUS_CONFIG[s].dot} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Priority & Sub-tasks */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-4 text-sm font-bold text-slate-900">
              ความสำคัญของงาน (Priority)
            </h3>
            <div className="space-y-3">
              {priorityOrder.map((p) => {
                const count = stats.priorityCounts[p];
                const pct =
                  stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={p} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <PriorityIcon priority={p} className="h-3.5 w-3.5" />
                        {PRIORITY_CONFIG[p].label}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {count}{" "}
                        <span className="font-normal text-slate-400">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${priorityBarColors[p]} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Subtasks Overview */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CheckSquare className="h-4 w-4 text-emerald-600" />
                ความคืบหน้า Sub-tasks รวม
              </h3>
              <span className="text-xs font-semibold text-emerald-700">
                {stats.doneSubtasks}/{stats.totalSubtasks} ({stats.subtaskRate}
                %)
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${stats.subtaskRate}%` }}
              />
            </div>
          </section>
          {/* Quick Wins Highlight */}
          {stats.quickWins.length > 0 && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-900">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Quick Wins แนะนำให้หยิบทำก่อน ({stats.quickWins.length})
              </h3>
              <div className="space-y-1.5">
                {stats.quickWins.map((issue) => (
                  <button
                    key={issue.id}
                    onClick={() => onSelectIssue(issue)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-left transition hover:border-emerald-400"
                  >
                    <span className="truncate text-xs font-medium text-slate-800">
                      <span className="mr-1.5 font-mono font-semibold text-emerald-700">
                        {issue.issue_key}
                      </span>
                      {issue.title}
                    </span>
                    <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      I:{issue.impact} • E:{issue.effort}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Team Workload + Deadlines & External */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Team Workload */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 text-blue-600" />
            ภาระงานในทีม (Workload)
          </h3>
          <div className="space-y-4">
            {stats.workload.map(({ user, total, done, active }) => {
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              return (
                <div key={user.id} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar
                        name={user.name}
                        color={user.avatar_color}
                        size="sm"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          {user.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          กำลังทำ {active} • เสร็จ {done}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-700">
                      {total} งาน
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>ยังไม่มอบหมาย (Unassigned)</span>
              <span className="font-semibold text-slate-700">
                {stats.unassignedCount} งาน
              </span>
            </div>
          </div>
        </section>

        {/* Overdue & Upcoming Deadlines */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Calendar className="h-4 w-4 text-amber-600" />
            เลยกำหนด & ใกล้ถึง Due Date
          </h3>
          {stats.overdue.length === 0 && stats.upcoming.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              ไม่มีงานเลยกำหนดหรือใกล้ถึง Due Date ใน 7 วันนี้
            </p>
          ) : (
            <div className="space-y-2">
              {[...stats.overdue, ...stats.upcoming].slice(0, 6).map((issue) => {
                const isOverdue = stats.overdue.some((o) => o.id === issue.id);
                return (
                  <button
                    key={issue.id}
                    onClick={() => onSelectIssue(issue)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <TypeIcon type={issue.type} className="h-3.5 w-3.5 shrink-0" />
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          {issue.issue_key}
                        </span>
                      </div>
                      <p className="truncate text-xs font-medium text-slate-800">
                        {issue.title}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        isOverdue
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {issue.due_date}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent External Intake */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Globe className="h-4 w-4 text-indigo-600" />
            งานล่าสุดจาก Public Form
          </h3>
          {stats.recentExternal.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              ยังไม่มีงานที่ส่งมาจาก Public Intake Form
            </p>
          ) : (
            <div className="space-y-2">
              {stats.recentExternal.map((issue) => (
                <button
                  key={issue.id}
                  onClick={() => onSelectIssue(issue)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-left transition hover:border-indigo-300"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-indigo-600">
                        {issue.issue_key}
                      </span>
                      <span className="truncate text-[11px] text-slate-500">
                        โดย {issue.external_reporter_name || "External"}
                      </span>
                    </div>
                    <p className="truncate text-xs font-medium text-slate-800">
                      {issue.title}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${STATUS_CONFIG[issue.status].bg} ${STATUS_CONFIG[issue.status].color}`}
                  >
                    {STATUS_CONFIG[issue.status].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
