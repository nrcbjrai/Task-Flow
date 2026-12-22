"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckSquare,
  FolderKanban,
  Globe,
  Link2,
  MessageSquare,
  Plus,
} from "lucide-react";
import type { Issue, IssueStatus } from "@/lib/types";
import {
  ALL_STATUSES,
  BOARD_COLUMNS,
  getQuadrantInfo,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
} from "@/lib/types";
import { Avatar } from "./Avatar";
import { PriorityIcon, TypeIcon } from "./IssueIcons";

interface KanbanBoardProps {
  issues: Issue[];
  showBacklogColumn: boolean;
  wipLimitInProgress: number;
  onSelectIssue: (issue: Issue) => void;
  onStatusChange: (issueId: number, status: IssueStatus) => Promise<void>;
  onOpenCreate: (status: IssueStatus) => void;
  onArchiveAllDone: () => Promise<void>;
}

export function KanbanBoard({
  issues,
  showBacklogColumn,
  wipLimitInProgress,
  onSelectIssue,
  onStatusChange,
  onOpenCreate,
  onArchiveAllDone,
}: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<IssueStatus | null>(null);
  const [archiving, setArchiving] = useState(false);

  const columns: IssueStatus[] = showBacklogColumn
    ? ALL_STATUSES
    : BOARD_COLUMNS;

  function handleDragStart(e: React.DragEvent, issueId: number) {
    setDraggingId(issueId);
    e.dataTransfer.setData("text/plain", String(issueId));
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent, col: IssueStatus) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCol !== col) setDragOverCol(col);
  }

  async function handleDrop(e: React.DragEvent, targetCol: IssueStatus) {
    e.preventDefault();
    const rawId = e.dataTransfer.getData("text/plain");
    const issueId = Number(rawId || draggingId);
    setDraggingId(null);
    setDragOverCol(null);
    if (!issueId) return;

    const issue = issues.find((i) => i.id === issueId);
    if (issue && issue.status !== targetCol) {
      await onStatusChange(issueId, targetCol);
    }
  }

  async function handleArchiveDoneClick() {
    if (!confirm("เก็บงานทั้งหมดในคอลัมน์ Done เข้า Archive ใช่หรือไม่? (สถิติบน Dashboard ยังอยู่ครบ)")) {
      return;
    }
    setArchiving(true);
    try {
      await onArchiveAllDone();
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {columns.map((col) => {
        const cfg = STATUS_CONFIG[col];
        const colIssues = issues.filter((i) => i.status === col);
        const isOver = dragOverCol === col;
        const isWipExceeded =
          col === "in_progress" &&
          wipLimitInProgress > 0 &&
          colIssues.length > wipLimitInProgress;

        return (
          <div
            key={col}
            onDragOver={(e) => handleDragOver(e, col)}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => handleDrop(e, col)}
            className={`flex min-h-[540px] w-72 shrink-0 flex-col rounded-2xl border transition-colors ${
              isOver
                ? "border-blue-400 bg-blue-50/60 ring-2 ring-blue-400/30"
                : isWipExceeded
                  ? "border-amber-400 bg-amber-50/50 ring-1 ring-amber-300"
                  : "border-slate-200 bg-slate-100/70"
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between px-3.5 py-3">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${cfg.dot}`} />
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  {cfg.label}
                </h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold shadow-2xs ${
                    isWipExceeded
                      ? "bg-amber-500 text-white"
                      : "bg-white text-slate-600"
                  }`}
                >
                  {col === "in_progress" && wipLimitInProgress > 0
                    ? `${colIssues.length}/${wipLimitInProgress}`
                    : colIssues.length}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {col === "done" && colIssues.length > 0 && (
                  <button
                    onClick={handleArchiveDoneClick}
                    disabled={archiving}
                    title="เก็บงาน Done ทั้งหมดเข้า Archive"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-600 shadow-2xs hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
                  >
                    <Archive className="h-3 w-3" />
                    Archive
                  </button>
                )}
                <button
                  onClick={() => onOpenCreate(col)}
                  title={`สร้างงานใน ${cfg.label}`}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isWipExceeded && (
              <div className="mx-2.5 mb-2 flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100/80 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                เกิน WIP Limit ({wipLimitInProgress}) — โฟกัสปิดงานเดิมก่อนนะ!
              </div>
            )}

            {/* Cards */}
            <div className="flex-1 space-y-2.5 px-2.5 pb-3">
              {colIssues.map((issue) => {
                const doneSub = issue.subtasks.filter((s) => s.is_done).length;
                const totalSub = issue.subtasks.length;
                const pct =
                  totalSub > 0 ? Math.round((doneSub / totalSub) * 100) : 0;
                const prioCfg = PRIORITY_CONFIG[issue.priority];
                const quadrant = getQuadrantInfo(issue.impact, issue.effort);

                return (
                  <div
                    key={issue.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, issue.id)}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverCol(null);
                    }}
                    onClick={() => onSelectIssue(issue)}
                    className={`cursor-grab rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition hover:border-blue-300 hover:shadow-md active:cursor-grabbing ${
                      draggingId === issue.id ? "opacity-40" : ""
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <TypeIcon type={issue.type} className="h-3.5 w-3.5" />
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          {issue.issue_key}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {quadrant && (
                          <span
                            className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${quadrant.badge}`}
                          >
                            {quadrant.label}
                          </span>
                        )}
                        {issue.source === "public_form" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                            <Globe className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mb-2 text-sm font-medium leading-snug text-slate-900">
                      {issue.title}
                    </p>

                    {(issue.project || issue.labels.length > 0) && (
                      <div className="mb-2 flex flex-wrap gap-1">
                        {issue.project && (
                          <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                            <FolderKanban className="h-2.5 w-2.5" />
                            {issue.project}
                          </span>
                        )}
                        {issue.labels.slice(0, 2).map((label) => (
                          <span
                            key={label}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    )}

                    {totalSub > 0 && (
                      <div className="mb-2.5 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <CheckSquare className="h-3 w-3" />
                            Sub-tasks
                          </span>
                          <span className="font-medium">
                            {doneSub}/{totalSub}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {(issue.start_date ||
                      issue.due_date ||
                      issue.finish_date) && (
                      <div className="mb-2 flex flex-wrap gap-1">
                        {issue.start_date && (
                          <span
                            title="Start Date"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            <Calendar className="h-2.5 w-2.5" />
                            Start: {issue.start_date}
                          </span>
                        )}
                        {issue.due_date && (
                          <span
                            title="Due Date"
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                              issue.status !== "done" &&
                              new Date(issue.due_date) <
                                new Date(new Date().toDateString())
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-amber-200 bg-amber-50 text-amber-700"
                            }`}
                          >
                            <Calendar className="h-2.5 w-2.5" />
                            Due: {issue.due_date}
                          </span>
                        )}
                        {issue.finish_date && (
                          <span
                            title="Finish Date"
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"
                          >
                            <Calendar className="h-2.5 w-2.5" />
                            Finish: {issue.finish_date}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${prioCfg.badge}`}
                        >
                          <PriorityIcon
                            priority={issue.priority}
                            className="h-2.5 w-2.5"
                          />
                          {prioCfg.label}
                        </span>
                        {issue.links.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                            <Link2 className="h-3 w-3" />
                            {issue.links.length}
                          </span>
                        )}
                        {issue.comments.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                            <MessageSquare className="h-3 w-3" />
                            {issue.comments.length}
                          </span>
                        )}
                      </div>

                      {issue.assignee ? (
                        <Avatar
                          name={issue.assignee.name}
                          color={issue.assignee.avatar_color}
                          size="xs"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400">
                          Unassigned
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                onClick={() => onOpenCreate(col)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-500 transition hover:border-blue-400 hover:bg-white hover:text-blue-600"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มงาน
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
