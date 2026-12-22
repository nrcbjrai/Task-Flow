"use client";

import {
  Bookmark,
  Bug,
  CheckSquare,
  Inbox,
  AlertCircle,
  ArrowUp,
  Minus,
  ArrowDown,
} from "lucide-react";
import type { IssuePriority, IssueType } from "@/lib/types";

export function TypeIcon({
  type,
  className = "h-4 w-4",
}: {
  type: IssueType;
  className?: string;
}) {
  switch (type) {
    case "story":
      return <Bookmark className={`${className} text-emerald-600`} />;
    case "bug":
      return <Bug className={`${className} text-red-600`} />;
    case "request":
      return <Inbox className={`${className} text-indigo-600`} />;
    default:
      return <CheckSquare className={`${className} text-blue-600`} />;
  }
}

export function PriorityIcon({
  priority,
  className = "h-3.5 w-3.5",
}: {
  priority: IssuePriority;
  className?: string;
}) {
  switch (priority) {
    case "urgent":
      return <AlertCircle className={`${className} text-red-600`} />;
    case "high":
      return <ArrowUp className={`${className} text-orange-600`} />;
    case "low":
      return <ArrowDown className={`${className} text-slate-400`} />;
    default:
      return <Minus className={`${className} text-amber-500`} />;
  }
}
