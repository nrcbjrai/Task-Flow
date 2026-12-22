"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  Calendar,
  CheckSquare,
  Globe,
  Link2,
  MessageSquare,
  Plus,
  ChevronDown,
  ChevronRight,
  FolderKanban,
} from "lucide-react";
import type { Issue, IssuePriority, IssueStatus, User } from "@/lib/types";
import {
  getQuadrantInfo,
  getValueEffortScore,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
} from "@/lib/types";
import { Avatar } from "./Avatar";
import { PriorityIcon, TypeIcon } from "./IssueIcons";

type BacklogSort =
  | "priority_desc"
  | "priority_asc"
  | "value_desc"
  | "due_date"
  | "default";

const PRIORITY_RANK: Record<IssuePriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

interface BacklogViewProps {
  issues: Issue[];
  users: User[];
  onSelectIssue: (issue: Issue) => void;
  onStatusChange: (issueId: number, status: IssueStatus) => Promise<void>;
  onQuickCreate: (title: string, status: IssueStatus) => Promise<void>;
}

export function BacklogView({
  issues,
  onSelectIssue,
  onStatusChange,
  onQuickCreate,
}: BacklogViewProps) {
  const [quickTitle, setQuickTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [sprintOpen, setSprintOpen] = useState(true);
  const [backlogOpen, setBacklogOpen] = useState(true);
  const [backlogSort, setBacklogSort] = useState<BacklogSort>("priority_desc");

  const activeItems = issues.filter((i) => i.status !== "backlog");
  const backlogItems = useMemo(() => {
    const items = issues.filter((i) => i.status === "backlog");
    if (backlogSort === "default") return items;
    return [...items].sort((a, b) => {
      if (backlogSort === "priority_desc") {
        const diff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        return diff !== 0 ? diff : a.id - b.id;
      }
      if (backlogSort === "priority_asc") {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return diff !== 0 ? diff : a.id - b.id;
      }
      if (backlogSort === "value_desc") {
        const scoreB = getValueEffortScore(b.impact, b.effort);
        const scoreA = getValueEffortScore(a.impact, a.effort);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      }
      if (backlogSort === "due_date") {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      }
      return 0;
    });
  }, [issues, backlogSort]);

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setCreating(true);
    try {
      await onQuickCreate(quickTitle.trim(), "backlog");
      setQuickTitle("");
    } finally {
      setCreating(false);
    }
  }

  function renderRow(issue: Issue, isBacklog: boolean) {
    const doneSub = issue.subtasks.filter((s) => s.is_done).length;
    const totalSub = issue.subtasks.length;
    const statusCfg = STATUS_CONFIG[issue.status];
    const prioCfg = PRIORITY_CONFIG[issue.priority];
    const quadrant = getQuadrantInfo(issue.impact, issue.effort);

    return (
      <div
        key={issue.id}
        onClick={() => onSelectIssue(issue)}
        className="group flex cursor-pointer flex-wrap items-center gap-3 border-b border-slate-100 bg-white px-4 py-3 transition hover:bg-blue-50/40 last:border-b-0"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <TypeIcon type={issue.type} className="h-4 w-4 shrink-0" />
          <span className="shrink-0 font-mono text-xs font-semibold text-slate-500">
            {issue.issue_key}
          </span>
          <span className="truncate text-sm font-medium text-slate-900 group-hover:text-blue-700">
            {issue.title}
          </span>
          {issue.project && (
            <span className="hidden shrink-0 items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 sm:inline-flex">
              <FolderKanban className="h-3 w-3" />
              {issue.project}
            </span>
          )}
          {quadrant && (
            <span
              title={`Impact ${issue.impact}/5 • Effort ${issue.effort}`}
              className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold md:inline-block ${quadrant.badge}`}
            >
              {quadrant.label}
            </span>
          )}
          {issue.source === "public_form" && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
              <Globe className="h-3 w-3" />
              External
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {issue.links.length > 0 && (
            <span
              title={`${issue.links.length} reference links`}
              className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex"
            >
              <Link2 className="h-3 w-3" />
              {issue.links.length}
            </span>
          )}
          {issue.comments.length > 0 && (
            <span
              title={`${issue.comments.length} comments`}
              className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex"
            >
              <MessageSquare className="h-3 w-3" />
              {issue.comments.length}
            </span>
          )}

          {issue.due_date && (
            <span
              title="Due Date"
              className={`hidden items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium lg:inline-flex ${
                issue.status !== "done" &&
                new Date(issue.due_date) < new Date(new Date().toDateString())
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              <Calendar className="h-3 w-3" />
              {issue.due_date}
            </span>
          )}

          {totalSub > 0 && (
            <span
              title={`Sub-tasks: ${doneSub}/${totalSub}`}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                doneSub === totalSub
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <CheckSquare className="h-3 w-3" />
              {doneSub}/{totalSub}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${prioCfg.badge}`}
          >
            <PriorityIcon priority={issue.priority} className="h-3 w-3" />
            {prioCfg.label}
          </span>

          {isBacklog ? (
            <button
              onClick={() => onStatusChange(issue.id, "todo")}
              title="ย้ายเข้า Kanban Board (To Do)"
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              ส่งเข้า Board
              <ArrowRight className="h-3 w-3" />
            </button>
          ) : (
            <select
              value={issue.status}
              onChange={(e) =>
                onStatusChange(issue.id, e.target.value as IssueStatus)
              }
              className={`rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold ${statusCfg.bg} ${statusCfg.color} focus:outline-none`}
            >
              <option value="backlog">Backlog</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="review">In Review</option>
              <option value="done">Done</option>
            </select>
          )}

          <div className="flex w-7 justify-center">
            {issue.assignee ? (
              <Avatar
                name={issue.assignee.name}
                color={issue.assignee.avatar_color}
                size="sm"
              />
            ) : (
              <span
                title="Unassigned"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-400"
              >
                —
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Backlog Section */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div
          onClick={() => setBacklogOpen(!backlogOpen)}
          className="flex cursor-pointer flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            {backlogOpen ? (
              <ChevronDown className="h-4 w-4 text-slate-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-500" />
            )}
            <h2 className="text-sm font-bold text-slate-800">
              Product Backlog
            </h2>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {backlogItems.length}
            </span>
          </div>
          <div
            className="flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="hidden items-center gap-1 text-xs text-slate-500 sm:inline-flex">
              <ArrowUpDown className="h-3.5 w-3.5" />
              เรียงตาม:
            </span>
            <select
              value={backlogSort}
              onChange={(e) => setBacklogSort(e.target.value as BacklogSort)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="priority_desc">Priority: สูง → ต่ำ</option>
              <option value="priority_asc">Priority: ต่ำ → สูง</option>
              <option value="value_desc">ความคุ้มค่า: Quick Win ก่อน</option>
              <option value="due_date">Due Date: ใกล้สุดก่อน</option>
              <option value="default">ลำดับเริ่มต้น</option>
            </select>
          </div>
        </div>

        {backlogOpen && (
          <div>
            {backlogItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                ยังไม่มีงานใน Backlog
              </div>
            ) : (
              backlogItems.map((issue) => renderRow(issue, true))
            )}

            <form
              onSubmit={handleQuickAdd}
              className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5"
            >
              <Plus className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="พิมพ์ชื่องานแล้วกด Enter เพื่อเพิ่มเข้า Backlog ทันที..."
                className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={creating || !quickTitle.trim()}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
              >
                {creating ? "กำลังเพิ่ม..." : "เพิ่มเข้า Backlog"}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Active Board Items Section */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <button
          onClick={() => setSprintOpen(!sprintOpen)}
          className="flex w-full items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            {sprintOpen ? (
              <ChevronDown className="h-4 w-4 text-slate-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-500" />
            )}
            <h2 className="text-sm font-bold text-slate-800">
              Active on Kanban Board
            </h2>
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
              {activeItems.length}
            </span>
          </div>
          <span className="text-xs text-slate-500">
            To Do • In Progress • In Review • Done
          </span>
        </button>

        {sprintOpen && (
          <div>
            {activeItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                ยังไม่มีงานบนบอร์ด กด &ldquo;ส่งเข้า Board&rdquo; จาก Backlog ด้านบนได้เลย
              </div>
            ) : (
              activeItems.map((issue) => renderRow(issue, false))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
