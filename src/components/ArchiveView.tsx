"use client";

import { ArchiveRestore, Calendar, FolderKanban } from "lucide-react";
import type { Issue } from "@/lib/types";
import { STATUS_CONFIG } from "@/lib/types";
import { Avatar } from "./Avatar";
import { TypeIcon } from "./IssueIcons";

interface ArchiveViewProps {
  issues: Issue[];
  onSelectIssue: (issue: Issue) => void;
  onUnarchive: (issueId: number) => Promise<void>;
}

export function ArchiveView({
  issues,
  onSelectIssue,
  onUnarchive,
}: ArchiveViewProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-bold text-slate-800">
            คลังงานที่เก็บถาวร (Archived Issues)
          </h3>
          <p className="text-xs text-slate-500">
            งานในนี้ถูกซ่อนจาก Backlog และ Kanban Board เพื่อให้บอร์ดสะอาด แต่ยังนับสถิติบน Dashboard ครบ
          </p>
        </div>
        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          {issues.length} งาน
        </span>
      </div>

      {issues.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-slate-400">
          ยังไม่มีงานใน Archive — สามารถกดปุ่ม Archive บนคอลัมน์ Done หรือในรายละเอียดงานได้
        </div>
      ) : (
        <div>
          {issues.map((issue) => (
            <div
              key={issue.id}
              onClick={() => onSelectIssue(issue)}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 transition hover:bg-slate-50 last:border-b-0"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <TypeIcon type={issue.type} className="h-4 w-4 shrink-0" />
                <span className="shrink-0 font-mono text-xs font-semibold text-slate-500">
                  {issue.issue_key}
                </span>
                <span className="truncate text-sm font-medium text-slate-800">
                  {issue.title}
                </span>
                {issue.project && (
                  <span className="hidden items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 sm:inline-flex">
                    <FolderKanban className="h-3 w-3" />
                    {issue.project}
                  </span>
                )}
              </div>

              <div
                className="flex items-center gap-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                {issue.finish_date && (
                  <span className="hidden items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline-flex">
                    <Calendar className="h-3 w-3" />
                    Finish: {issue.finish_date}
                  </span>
                )}
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_CONFIG[issue.status].bg} ${STATUS_CONFIG[issue.status].color}`}
                >
                  {STATUS_CONFIG[issue.status].label}
                </span>
                {issue.assignee && (
                  <Avatar
                    name={issue.assignee.name}
                    color={issue.assignee.avatar_color}
                    size="xs"
                  />
                )}
                <button
                  onClick={() => onUnarchive(issue.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  กู้คืน
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
