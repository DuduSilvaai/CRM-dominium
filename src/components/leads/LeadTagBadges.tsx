import { LeadTag } from "@/hooks/useLeadTags";

interface LeadTagBadgesProps {
  tags: LeadTag[];
  max?: number;
  size?: "sm" | "xs";
}

/**
 * Renders tag badges with the user-chosen hex color.
 * Uses inline style for the dynamic color (legitimate user data, not theme).
 */
export function LeadTagBadges({ tags, max = 3, size = "xs" }: LeadTagBadgesProps) {
  if (!tags || tags.length === 0) return null;

  const visible = tags.slice(0, max);
  const overflow = tags.length - visible.length;
  const padding = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs";

  return (
    <div className="flex flex-wrap gap-1">
      {visible.map((tag) => (
        <span
          key={tag.id}
          className={`inline-flex items-center rounded-full font-medium leading-none ${padding}`}
          style={{
            backgroundColor: `${tag.color}22`,
            color: tag.color,
            border: `1px solid ${tag.color}55`,
          }}
        >
          {tag.name}
        </span>
      ))}
      {overflow > 0 && (
        <span
          className={`inline-flex items-center rounded-full font-medium leading-none bg-muted text-muted-foreground ${padding}`}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}
