export type IssueStatus = "backlog" | "todo" | "in_progress" | "review" | "done";
export type IssuePriority = "urgent" | "high" | "medium" | "low";
export type IssueType = "story" | "task" | "bug" | "request";
export type IssueSource = "internal" | "public_form";
export type IssueEffort = "S" | "M" | "L";

export interface User {
  id: number;
  name: string;
  username: string;
  avatar_color: string;
  role: string;
  created_at: string;
}

export interface IssueLink {
  title: string;
  url: string;
}

export interface Subtask {
  id: number;
  issue_id: number;
  title: string;
  is_done: boolean;
  assignee_id: number | null;
  assignee?: Pick<User, "id" | "name" | "avatar_color"> | null;
  position: number;
  created_at: string;
}

export interface Comment {
  id: number;
  issue_id: number;
  user_id: number;
  user?: Pick<User, "id" | "name" | "username" | "avatar_color"> | null;
  content: string;
  created_at: string;
}

export interface WorkspaceSettings {
  wip_limit_in_progress: number;
  discord_webhook_url: string;
  telegram_bot_token: string;
  telegram_chat_id: string;
  custom_webhook_url: string;
}

export interface Issue {
  id: number;
  issue_key: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  type: IssueType;
  labels: string[];
  project: string | null;
  impact: number; // 1-5
  effort: IssueEffort; // S | M | L
  links: IssueLink[];
  is_archived: boolean;
  assignee_id: number | null;
  assignee?: Pick<User, "id" | "name" | "username" | "avatar_color"> | null;
  reporter_id: number | null;
  reporter?: Pick<User, "id" | "name" | "username" | "avatar_color"> | null;
  external_reporter_name: string | null;
  external_reporter_email: string | null;
  source: IssueSource;
  position: number;
  start_date: string | null;
  due_date: string | null;
  finish_date: string | null;
  created_at: string;
  updated_at: string;
  subtasks: Subtask[];
  comments: Comment[];
}

export function getValueEffortScore(impact: number, effort: IssueEffort): number {
  const effortWeight = effort === "S" ? 1 : effort === "M" ? 2 : 3;
  return Number((impact / effortWeight).toFixed(2));
}

export function getQuadrantInfo(
  impact: number,
  effort: IssueEffort
): { label: string; badge: string } | null {
  if (impact >= 4 && (effort === "S" || (impact === 5 && effort === "M"))) {
    return {
      label: "Quick Win",
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    };
  }
  if (impact >= 4 && effort === "L") {
    return {
      label: "Big Bet",
      badge: "bg-purple-100 text-purple-800 border-purple-200",
    };
  }
  if (impact <= 2 && effort === "L") {
    return {
      label: "Low ROI",
      badge: "bg-rose-100 text-rose-700 border-rose-200",
    };
  }
  if (impact <= 3 && effort === "S") {
    return {
      label: "Fill-in",
      badge: "bg-sky-100 text-sky-700 border-sky-200",
    };
  }
  return null;
}

export const STATUS_CONFIG: Record<
  IssueStatus,
  { label: string; color: string; bg: string; dot: string }
> = {
  backlog: {
    label: "Backlog",
    color: "text-slate-600",
    bg: "bg-slate-100",
    dot: "bg-slate-400",
  },
  todo: {
    label: "To Do",
    color: "text-blue-700",
    bg: "bg-blue-50",
    dot: "bg-blue-500",
  },
  in_progress: {
    label: "In Progress",
    color: "text-amber-700",
    bg: "bg-amber-50",
    dot: "bg-amber-500",
  },
  review: {
    label: "In Review",
    color: "text-purple-700",
    bg: "bg-purple-50",
    dot: "bg-purple-500",
  },
  done: {
    label: "Done",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    dot: "bg-emerald-500",
  },
};

export const BOARD_COLUMNS: IssueStatus[] = [
  "todo",
  "in_progress",
  "review",
  "done",
];

export const ALL_STATUSES: IssueStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "review",
  "done",
];

export const PRIORITY_CONFIG: Record<
  IssuePriority,
  { label: string; badge: string }
> = {
  urgent: { label: "Urgent", badge: "bg-red-100 text-red-700 border-red-200" },
  high: {
    label: "High",
    badge: "bg-orange-100 text-orange-700 border-orange-200",
  },
  medium: {
    label: "Medium",
    badge: "bg-amber-100 text-amber-700 border-amber-200",
  },
  low: {
    label: "Low",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const TYPE_CONFIG: Record<
  IssueType,
  { label: string; color: string }
> = {
  story: { label: "Story", color: "text-emerald-600" },
  task: { label: "Task", color: "text-blue-600" },
  bug: { label: "Bug", color: "text-red-600" },
  request: { label: "Request", color: "text-indigo-600" },
};
