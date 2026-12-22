"use client";

import { useState, useEffect } from "react";
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Globe,
  Calendar,
  Tag,
  Link2,
  ExternalLink,
  MessageSquare,
  Send,
  Archive,
  ArchiveRestore,
  FolderKanban,
  Sparkles,
} from "lucide-react";
import type {
  Issue,
  IssueEffort,
  IssuePriority,
  IssueStatus,
  IssueType,
  User,
} from "@/lib/types";
import { ALL_STATUSES, getQuadrantInfo, STATUS_CONFIG } from "@/lib/types";
import { Avatar } from "./Avatar";
import { TypeIcon } from "./IssueIcons";

interface IssueDetailDrawerProps {
  issue: Issue;
  users: User[];
  existingProjects: string[];
  onClose: () => void;
  onUpdated: (issue: Issue) => void;
  onDeleted: (issueId: number) => void;
}

export function IssueDetailDrawer({
  issue,
  users,
  existingProjects,
  onClose,
  onUpdated,
  onDeleted,
}: IssueDetailDrawerProps) {
  const [title, setTitle] = useState(issue.title);
  const [description, setDescription] = useState(issue.description);
  const [labelsInput, setLabelsInput] = useState(issue.labels.join(", "));
  const [projectInput, setProjectInput] = useState(issue.project ?? "");
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [newSubtaskAssignee, setNewSubtaskAssignee] = useState<string>("");
  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newComment, setNewComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  useEffect(() => {
    setTitle(issue.title);
    setDescription(issue.description);
    setLabelsInput(issue.labels.join(", "));
    setProjectInput(issue.project ?? "");
  }, [issue.id, issue.title, issue.description, issue.labels, issue.project]);

  async function patchIssue(payload: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data.issue);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveText() {
    const cleanLabels = labelsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await patchIssue({
      title: title.trim() || issue.title,
      description,
      labels: cleanLabels,
      project: projectInput.trim() || null,
    });
  }

  async function handleAddLink(e: React.FormEvent) {
    e.preventDefault();
    let url = newLinkUrl.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) {
        alert("รองรับเฉพาะลิงก์ http:// หรือ https:// เท่านั้น");
        return;
      }
      url = `https://${url}`;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        alert("รองรับเฉพาะลิงก์ http:// หรือ https:// เท่านั้น");
        return;
      }
    } catch {
      alert("รูปแบบ URL ไม่ถูกต้อง");
      return;
    }
    const linkTitle = newLinkTitle.trim() || url;
    const nextLinks = [...issue.links, { title: linkTitle, url }];
    await patchIssue({ links: nextLinks });
    setNewLinkTitle("");
    setNewLinkUrl("");
  }

  async function handleRemoveLink(index: number) {
    const nextLinks = issue.links.filter((_, idx) => idx !== index);
    await patchIssue({ links: nextLinks });
  }

  async function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    setAddingSubtask(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}/subtasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newSubtaskTitle.trim(),
          assignee_id: newSubtaskAssignee ? Number(newSubtaskAssignee) : null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data.issue);
        setNewSubtaskTitle("");
        setNewSubtaskAssignee("");
      }
    } finally {
      setAddingSubtask(false);
    }
  }

  async function handleToggleSubtask(subtaskId: number, currentDone: boolean) {
    const res = await fetch(`/api/subtasks/${subtaskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_done: !currentDone }),
    });
    if (res.ok) {
      const data = await res.json();
      onUpdated(data.issue);
    }
  }

  async function handleSubtaskAssignee(subtaskId: number, assigneeId: string) {
    const res = await fetch(`/api/subtasks/${subtaskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignee_id: assigneeId ? Number(assigneeId) : null,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      onUpdated(data.issue);
    }
  }

  async function handleDeleteSubtask(subtaskId: number) {
    const res = await fetch(`/api/subtasks/${subtaskId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = await res.json();
      onUpdated(data.issue);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newComment.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data.issue);
        setNewComment("");
      }
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    const res = await fetch(`/api/comments/${commentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = await res.json();
      onUpdated(data.issue);
    }
  }

  async function handleDeleteIssue() {
    if (!confirm(`ต้องการลบงาน ${issue.issue_key} ใช่หรือไม่?`)) return;
    const res = await fetch(`/api/issues/${issue.id}`, { method: "DELETE" });
    if (res.ok) {
      onDeleted(issue.id);
      onClose();
    }
  }

  const doneCount = issue.subtasks.filter((s) => s.is_done).length;
  const totalCount = issue.subtasks.length;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const quadrant = getQuadrantInfo(issue.impact, issue.effort);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <TypeIcon type={issue.type} className="h-4 w-4" />
            <span className="font-mono text-sm font-semibold text-slate-600">
              {issue.issue_key}
            </span>
            {quadrant && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${quadrant.badge}`}
              >
                <Sparkles className="h-3 w-3" />
                {quadrant.label}
              </span>
            )}
            {issue.source === "public_form" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                <Globe className="h-3 w-3" />
                External Intake
              </span>
            )}
            {issue.is_archived && (
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                Archived
              </span>
            )}
            {saving && (
              <span className="text-xs text-slate-400">กำลังบันทึก...</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => patchIssue({ is_archived: !issue.is_archived })}
              title={issue.is_archived ? "กู้คืนจาก Archive" : "เก็บเข้า Archive"}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              {issue.is_archived ? (
                <ArchiveRestore className="h-4 w-4 text-blue-600" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
            </button>
            <button
              onClick={handleDeleteIssue}
              title="ลบงานนี้"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Title & Description */}
          <div className="space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleSaveText}
              className="w-full rounded-lg border border-transparent px-2 py-1 text-xl font-bold text-slate-900 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                รายละเอียด (Description)
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleSaveText}
                placeholder="เพิ่มรายละเอียดงาน..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                Status
              </label>
              <select
                value={issue.status}
                onChange={(e) =>
                  patchIssue({ status: e.target.value as IssueStatus })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-blue-500 focus:outline-none"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_CONFIG[s].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                Priority
              </label>
              <select
                value={issue.priority}
                onChange={(e) =>
                  patchIssue({ priority: e.target.value as IssuePriority })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-blue-500 focus:outline-none"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                Type
              </label>
              <select
                value={issue.type}
                onChange={(e) =>
                  patchIssue({ type: e.target.value as IssueType })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-blue-500 focus:outline-none"
              >
                <option value="story">Story</option>
                <option value="task">Task</option>
                <option value="bug">Bug</option>
                <option value="request">Request</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                Assignee
              </label>
              <select
                value={issue.assignee_id ?? ""}
                onChange={(e) =>
                  patchIssue({
                    assignee_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500">
                <FolderKanban className="h-3 w-3" /> Project
              </label>
              <input
                type="text"
                list="drawer-projects-list"
                value={projectInput}
                onChange={(e) => setProjectInput(e.target.value)}
                onBlur={handleSaveText}
                placeholder="เช่น IoT, AI"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <datalist id="drawer-projects-list">
                {existingProjects.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500">
                <Tag className="h-3 w-3" /> Labels
              </label>
              <input
                type="text"
                value={labelsInput}
                onChange={(e) => setLabelsInput(e.target.value)}
                onBlur={handleSaveText}
                placeholder="ui, bug"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                Impact (1–5)
              </label>
              <select
                value={issue.impact}
                onChange={(e) => patchIssue({ impact: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-blue-500 focus:outline-none"
              >
                <option value={5}>5 — สูงมาก</option>
                <option value={4}>4 — สูง</option>
                <option value={3}>3 — ปานกลาง</option>
                <option value={2}>2 — น้อย</option>
                <option value={1}>1 — ต่ำมาก</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                Effort (S/M/L)
              </label>
              <select
                value={issue.effort}
                onChange={(e) =>
                  patchIssue({ effort: e.target.value as IssueEffort })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-blue-500 focus:outline-none"
              >
                <option value="S">S — ไว</option>
                <option value="M">M — กลาง</option>
                <option value="L">L — ใหญ่</option>
              </select>
            </div>

            <div className="hidden sm:block" />

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500">
                <Calendar className="h-3 w-3" /> Start Date
              </label>
              <input
                type="date"
                value={issue.start_date ?? ""}
                onChange={(e) =>
                  patchIssue({ start_date: e.target.value || null })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500">
                <Calendar className="h-3 w-3" /> Due Date
              </label>
              <input
                type="date"
                value={issue.due_date ?? ""}
                onChange={(e) =>
                  patchIssue({ due_date: e.target.value || null })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500">
                <Calendar className="h-3 w-3" /> Finish Date
              </label>
              <input
                type="date"
                value={issue.finish_date ?? ""}
                onChange={(e) =>
                  patchIssue({ finish_date: e.target.value || null })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Reporter info */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-500">
                ผู้แจ้ง (Reporter):
              </span>
              {issue.source === "public_form" ? (
                <span className="font-medium text-indigo-700">
                  {issue.external_reporter_name || "External User"}
                  {issue.external_reporter_email
                    ? ` (${issue.external_reporter_email})`
                    : ""}
                </span>
              ) : issue.reporter ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                  <Avatar
                    name={issue.reporter.name}
                    color={issue.reporter.avatar_color}
                    size="xs"
                  />
                  {issue.reporter.name}
                </span>
              ) : (
                <span>System</span>
              )}
            </div>
            <span className="text-slate-400">
              สร้างเมื่อ {new Date(issue.created_at).toLocaleString("th-TH")}
            </span>
          </div>

          {/* Reference Links Section */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Link2 className="h-4 w-4 text-blue-600" />
              Reference Links ({issue.links.length})
            </h3>

            {issue.links.length > 0 && (
              <div className="space-y-1.5">
                {issue.links.map((link, idx) => (
                  <div
                    key={`${link.url}-${idx}`}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-blue-700 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{link.title}</span>
                    </a>
                    <button
                      onClick={() => handleRemoveLink(idx)}
                      className="rounded p-1 text-slate-300 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                      title="ลบลิงก์"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddLink} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newLinkTitle}
                onChange={(e) => setNewLinkTitle(e.target.value)}
                placeholder="ชื่อลิงก์ (เช่น GitHub Repo)"
                className="w-40 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://..."
                className="min-w-[160px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newLinkUrl.trim()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                แนบลิงก์
              </button>
            </form>
          </div>

          {/* Sub-tasks Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Sub-tasks ({doneCount}/{totalCount})
              </h3>
              {totalCount > 0 && (
                <span className="text-xs font-medium text-slate-500">
                  {progressPct}% เสร็จแล้ว
                </span>
              )}
            </div>

            {totalCount > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            <div className="space-y-2">
              {issue.subtasks.map((st) => (
                <div
                  key={st.id}
                  className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 hover:border-slate-300"
                >
                  <button
                    onClick={() => handleToggleSubtask(st.id, st.is_done)}
                    className="shrink-0 text-slate-400 hover:text-emerald-600"
                  >
                    {st.is_done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <span
                    className={`flex-1 text-sm ${
                      st.is_done
                        ? "text-slate-400 line-through"
                        : "text-slate-800"
                    }`}
                  >
                    {st.title}
                  </span>

                  <select
                    value={st.assignee_id ?? ""}
                    onChange={(e) =>
                      handleSubtaskAssignee(st.id, e.target.value)
                    }
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleDeleteSubtask(st.id)}
                    className="rounded p-1 text-slate-300 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                    title="ลบ sub-task"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSubtask} className="flex gap-2 pt-1">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                placeholder="เพิ่ม Sub-task ใหม่..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <select
                value={newSubtaskAssignee}
                onChange={(e) => setNewSubtaskAssignee(e.target.value)}
                className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Assignee</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={addingSubtask || !newSubtaskTitle.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                เพิ่ม
              </button>
            </form>
          </div>

          {/* Comments / Discussion Section */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Comments & Discussion ({issue.comments.length})
            </h3>

            {issue.comments.length === 0 ? (
              <p className="text-xs text-slate-400">
                ยังไม่มีคอมเมนต์ — ใช้พื้นที่นี้คุยรายละเอียดหรืออัปเดตงานกับทีมได้เลย
              </p>
            ) : (
              <div className="space-y-2.5">
                {issue.comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="group rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={cm.user?.name ?? "?"}
                          color={cm.user?.avatar_color}
                          size="xs"
                        />
                        <span className="text-xs font-semibold text-slate-800">
                          {cm.user?.name ?? "User"}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(cm.created_at).toLocaleString("th-TH")}
                        </span>
                      </div>
                      <button
                        onClick={() => handleDeleteComment(cm.id)}
                        className="rounded p-1 text-slate-300 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                        title="ลบคอมเมนต์"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap pl-7 text-sm text-slate-700">
                      {cm.content}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="พิมพ์คอมเมนต์ หรือถามรายละเอียดเพิ่ม..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={postingComment || !newComment.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                ส่ง
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
