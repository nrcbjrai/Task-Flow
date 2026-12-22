"use client";

interface AvatarProps {
  name: string;
  color?: string;
  size?: "xs" | "sm" | "md";
}

export function Avatar({ name, color = "#3b82f6", size = "sm" }: AvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const sizeClass =
    size === "xs"
      ? "h-5 w-5 text-[10px]"
      : size === "md"
        ? "h-8 w-8 text-xs"
        : "h-6 w-6 text-[11px]";

  return (
    <span
      title={name}
      style={{ backgroundColor: color }}
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-xs`}
    >
      {initials || "?"}
    </span>
  );
}
