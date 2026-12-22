"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Archive,
  Kanban,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  Plus,
  Search,
  Settings,
  LogOut,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Layers,
} from "lucide-react";
import type { Issue, IssueStatus, User, WorkspaceSettings } from "@/lib/types";
import { Avatar } from "./Avatar";
import { DashboardView } from "./DashboardView";
import { BacklogView } from "./BacklogView";
import { KanbanBoard } from "./KanbanBoard";
import { ArchiveView } from "./ArchiveView";
import { CreateIssueModal } from "./CreateIssueModal";
import { IssueDetailDrawer } from "./IssueDetailDrawer";
import { SettingsModal } from "./SettingsModal";
import { ChangePasswordModal } from "./ChangePasswordModal";

interface WorkspaceAppProps {
  currentUser: User;
  initialIssues: Issue[];
  initialUsers: User[];
  initialSettings: WorkspaceSettings;
}

export function WorkspaceApp({
  currentUser,
  initialIssues,
  initialUsers,
  initialSettings,
}: WorkspaceAppProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "backlog" | "board" | "archive"
  >("dashboard");
  const [issues, setIssues] = useState<Issue[]>(initialIssues);
  const [users] = useState<User[]>(initialUsers);
  const [settings, setSettings] = useState<WorkspaceSettings>(initialSettings);

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [showBacklogCol, setShowBacklogCol] = useState(false);

  const [selectedIssueId, setSelectedIssueId] = useState<number | null>(null);
  const [createModalStatus, setCreateModalStatus] =
    useState<IssueStatus | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  const existingProjects = useMemo(() => {
    const set = new Set<string>();
    for (const i of issues) {
      if (i.project) set.add(i.project);
    }
    return Array.from(set).sort();
  }, [issues]);

  const activeIssues = useMemo(
    () => issues.filter((i) => !i.is_archived),
    [issues]
  );

  const archivedIssues = useMemo(
    () => issues.filter((i) => i.is_archived),
    [issues]
  );

  const filteredActiveIssues = useMemo(() => {
    return activeIssues.filter((issue) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          issue.title.toLowerCase().includes(q) ||
          issue.issue_key.toLowerCase().includes(q) ||
          issue.description.toLowerCase().includes(q) ||
          (issue.project && issue.project.toLowerCase().includes(q)) ||
          issue.labels.some((l) => l.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (priorityFilter !== "all" && issue.priority !== priorityFilter) {
        return false;
      }
      if (projectFilter !== "all") {
        if (projectFilter === "none" && issue.project !== null) return false;
        if (projectFilter !== "none" && issue.project !== projectFilter)
          return false;
      }
      if (assigneeFilter === "unassigned" && issue.assignee_id !== null) {
        return false;
      }
      if (
        assigneeFilter !== "all" &&
        assigneeFilter !== "unassigned" &&
        String(issue.assignee_id) !== assigneeFilter
      ) {
        return false;
      }
      if (sourceFilter !== "all" && issue.source !== sourceFilter) {
        return false;
      }
      return true;
    });
  }, [
    activeIssues,
    search,
    priorityFilter,
    projectFilter,
    assigneeFilter,
    sourceFilter,
  ]);

  async function refreshIssues() {
    setRefreshing(true);
    setRefreshed(false);
    const start = Date.now();
    try {
      const res = await fetch(`/api/issues?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setIssues(data.issues);
        router.refresh();
        const elapsed = Date.now() - start;
        if (elapsed < 300) {
          await new Promise((r) => setTimeout(r, 300 - elapsed));
        }
        setRefreshed(true);
        setTimeout(() => setRefreshed(false), 1800);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleStatusChange(issueId: number, status: IssueStatus) {
    setIssues((prev) =>
      prev.map((i) => (i.id === issueId ? { ...i, status } : i))
    );
    const res = await fetch(`/api/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = await res.json();
      setIssues((prev) =>
        prev.map((i) => (i.id === issueId ? data.issue : i))
      );
    } else {
      await refreshIssues();
    }
  }

  async function handleQuickCreate(title: string, status: IssueStatus) {
    const res = await fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, status, priority: "medium", type: "task" }),
    });
    if (res.ok) {
      const data = await res.json();
      setIssues((prev) => [data.issue, ...prev]);
    }
  }

  async function handleArchiveAllDone() {
    const res = await fetch("/api/issues/archive-done", { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setIssues(data.issues);
    }
  }

  async function handleUnarchive(issueId: number) {
    const res = await fetch(`/api/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: false }),
    });
    if (res.ok) {
      const data = await res.json();
      setIssues((prev) =>
        prev.map((i) => (i.id === issueId ? data.issue : i))
      );
    }
  }

  function handleIssueUpdated(updated: Issue) {
    setIssues((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  }

  function handleIssueDeleted(issueId: number) {
    setIssues((prev) => prev.filter((i) => i.id !== issueId));
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function handleCopyPublicLink() {
    const url = `${window.location.origin}/submit`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  const backlogCount = activeIssues.filter((i) => i.status === "backlog").length;
  const externalCount = issues.filter((i) => i.source === "public_form").length;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-900">
              TaskFlow
            </h1>
            <p className="text-[11px] text-slate-500">Project Workspace</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Planning
          </div>
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "dashboard"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </span>
          </button>

          <button
            onClick={() => setActiveTab("backlog")}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "backlog"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ListTodo className="h-4 w-4" />
              Backlog
            </span>
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {backlogCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("board")}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "board"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Kanban className="h-4 w-4" />
              Kanban Board
            </span>
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {activeIssues.length - backlogCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("archive")}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeTab === "archive"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Archive className="h-4 w-4" />
              Archive
            </span>
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {archivedIssues.length}
            </span>
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
          >
            <Settings className="h-4 w-4" />
            ตั้งค่า & แจ้งเตือน
          </button>

          {/* Public Intake Card */}
          <div className="pt-4">
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              External Intake
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
              <p className="text-xs font-semibold text-indigo-900">
                Public Intake Form
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-indigo-700/90">
                แชร์ลิงก์ให้คนภายนอกส่งงานเข้า Backlog ได้ทันที ({externalCount} งาน)
              </p>
              <div className="mt-2.5 flex gap-1.5">
                <button
                  onClick={handleCopyPublicLink}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-xs font-medium text-indigo-700 shadow-2xs hover:bg-indigo-50"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
                <Link
                  href="/submit"
                  target="_blank"
                  className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                  title="เปิดหน้าฟอร์ม"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Team Members */}
          <div className="pt-4">
            <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              ทีมงาน ({users.length})
            </div>
            <div className="space-y-1.5 px-2">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center gap-2 text-xs text-slate-600"
                >
                  <Avatar name={u.name} color={u.avatar_color} size="xs" />
                  <span className="truncate">{u.name}</span>
                </div>
              ))}
            </div>
          </div>
        </nav>

        {/* User Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar
              name={currentUser.name}
              color={currentUser.avatar_color}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {currentUser.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                @{currentUser.username}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setChangePwdOpen(true)}
              title="เปลี่ยนรหัสผ่าน"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Mobile Tab Switcher */}
              <div className="flex rounded-xl bg-slate-100 p-1 lg:hidden">
                <button
                  onClick={() => setActiveTab("dashboard")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    activeTab === "dashboard"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab("backlog")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    activeTab === "backlog"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Backlog
                </button>
                <button
                  onClick={() => setActiveTab("board")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    activeTab === "board"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Board
                </button>
                <button
                  onClick={() => setActiveTab("archive")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    activeTab === "archive"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Archive
                </button>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {activeTab === "dashboard"
                  ? "Dashboard"
                  : activeTab === "backlog"
                    ? "Backlog"
                    : activeTab === "board"
                      ? "Kanban Board"
                      : "Archive"}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setChangePwdOpen(true)}
                title="เปลี่ยนรหัสผ่าน"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setSettingsOpen(true)}
                title="ตั้งค่า WIP Limit & แจ้งเตือน"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={refreshIssues}
                disabled={refreshing}
                title="รีเฟรชข้อมูล (ดูงานใหม่จาก Public Form)"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  refreshed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {refreshed ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    อัปเดตแล้ว
                  </>
                ) : (
                  <>
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                    />
                    {refreshing ? "กำลังรีเฟรช..." : "รีเฟรช"}
                  </>
                )}
              </button>
              <button
                onClick={() =>
                  setCreateModalStatus(
                    activeTab === "backlog" ? "backlog" : "todo"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                สร้างงานใหม่
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          {(activeTab === "backlog" || activeTab === "board") && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px] max-w-xs flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่องาน, TF-..., โปรเจกต์..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              {existingProjects.length > 0 && (
                <select
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">Project: ทั้งหมด</option>
                  <option value="none">ไม่ระบุ Project</option>
                  {existingProjects.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">Priority: ทั้งหมด</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">Assignee: ทุกคน</option>
                <option value="unassigned">ยังไม่มอบหมาย</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">ที่มา: ทั้งหมด</option>
                <option value="public_form">External Public Form</option>
                <option value="internal">สร้างภายในทีม</option>
              </select>

              {activeTab === "board" && (
                <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={showBacklogCol}
                    onChange={(e) => setShowBacklogCol(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  แสดงคอลัมน์ Backlog
                </label>
              )}
            </div>
          )}
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6">
          {activeTab === "dashboard" ? (
            <DashboardView
              issues={issues}
              users={users}
              onSelectIssue={(i) => setSelectedIssueId(i.id)}
            />
          ) : activeTab === "backlog" ? (
            <BacklogView
              issues={filteredActiveIssues}
              users={users}
              onSelectIssue={(i) => setSelectedIssueId(i.id)}
              onStatusChange={handleStatusChange}
              onQuickCreate={handleQuickCreate}
            />
          ) : activeTab === "board" ? (
            <KanbanBoard
              issues={filteredActiveIssues}
              showBacklogColumn={showBacklogCol}
              wipLimitInProgress={settings.wip_limit_in_progress}
              onSelectIssue={(i) => setSelectedIssueId(i.id)}
              onStatusChange={handleStatusChange}
              onOpenCreate={(status) => setCreateModalStatus(status)}
              onArchiveAllDone={handleArchiveAllDone}
            />
          ) : (
            <ArchiveView
              issues={archivedIssues}
              onSelectIssue={(i) => setSelectedIssueId(i.id)}
              onUnarchive={handleUnarchive}
            />
          )}
        </main>
      </div>

      {/* Create Issue Modal */}
      {createModalStatus && (
        <CreateIssueModal
          defaultStatus={createModalStatus}
          users={users}
          existingProjects={existingProjects}
          onClose={() => setCreateModalStatus(null)}
          onCreated={(issue) => setIssues((prev) => [issue, ...prev])}
        />
      )}

      {/* Issue Detail Drawer */}
      {selectedIssue && (
        <IssueDetailDrawer
          issue={selectedIssue}
          users={users}
          existingProjects={existingProjects}
          onClose={() => setSelectedIssueId(null)}
          onUpdated={handleIssueUpdated}
          onDeleted={handleIssueDeleted}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onSaved={setSettings}
        />
      )}

      {/* Change Password Modal */}
      {changePwdOpen && (
        <ChangePasswordModal
          username={currentUser.username}
          onClose={() => setChangePwdOpen(false)}
        />
      )}
    </div>
  );
}
