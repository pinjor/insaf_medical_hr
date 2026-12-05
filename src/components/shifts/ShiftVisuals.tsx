import { Clock, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = { dot: string; bar: string; soft: string; text: string };

// Static class strings so Tailwind keeps them in the build.
const TONES: Record<string, Tone> = {
  primary: { dot: "bg-primary", bar: "border-l-primary", soft: "bg-primary/[0.06] hover:bg-primary/10", text: "text-primary" },
  secondary: { dot: "bg-secondary", bar: "border-l-secondary", soft: "bg-secondary/[0.07] hover:bg-secondary/[0.12]", text: "text-secondary" },
  success: { dot: "bg-success", bar: "border-l-success", soft: "bg-success/[0.07] hover:bg-success/[0.12]", text: "text-success" },
  warning: { dot: "bg-warning", bar: "border-l-warning", soft: "bg-warning/10 hover:bg-warning/[0.15]", text: "text-warning" },
  info: { dot: "bg-info", bar: "border-l-info", soft: "bg-info/[0.07] hover:bg-info/[0.12]", text: "text-info" },
  destructive: { dot: "bg-destructive", bar: "border-l-destructive", soft: "bg-destructive/[0.06] hover:bg-destructive/10", text: "text-destructive" },
};

export const shiftTone = (color?: string | null): Tone => {
  const c = color || "bg-primary";
  const key = Object.keys(TONES).find((k) => c.includes(k));
  return TONES[key || "primary"];
};

const hhmm = (t?: string | null) => (t ? t.slice(0, 5) : "--:--");
// "09:00" -> "09", "09:30" -> "09:30" (keeps roster chips short)
const shortTime = (t?: string | null) => {
  const v = hhmm(t);
  return v.endsWith(":00") ? v.slice(0, 2) : v;
};

interface TemplateChipProps {
  name: string;
  color?: string | null;
  start?: string | null;
  end?: string | null;
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
}

/** Compact, single-line shift template card. */
export const ShiftTemplateChip = ({ name, color, start, end, onEdit, onDelete, editLabel, deleteLabel }: TemplateChipProps) => {
  const tone = shiftTone(color);
  return (
    <div className="group flex h-12 items-center gap-3 rounded-xl border border-border/70 bg-card pl-3 pr-1.5 shadow-[var(--shadow-sm)] transition-all hover:border-primary/30 hover:shadow-[var(--shadow-md)]">
      <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_0_3px_hsl(var(--muted))]", tone.dot)} />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground" title={name}>
        {name}
      </span>
      <span className="flex shrink-0 items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
        <Clock className="h-3 w-3" />
        {hhmm(start)}–{hhmm(end)}
      </span>
      {(onEdit || onDelete) && (
        <div className="flex shrink-0 items-center opacity-60 transition-opacity group-hover:opacity-100">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title={editLabel}
              aria-label={editLabel}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              title={deleteLabel}
              aria-label={deleteLabel}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface ShiftChipProps {
  label: string;
  templateName: string;
  color?: string | null;
  start?: string | null;
  end?: string | null;
  compact?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
}

/** One-line roster entry: colored bar, name, time. Actions show on hover. */
export const ShiftChip = ({ label, templateName, color, start, end, compact, onEdit, onDelete, editLabel, deleteLabel }: ShiftChipProps) => {
  const tone = shiftTone(color);
  const time = `${hhmm(start)}–${hhmm(end)}`;
  const shortRange = `${shortTime(start)}–${shortTime(end)}`;
  return (
    <div
      title={`${label} · ${templateName} · ${time}`}
      className={cn(
        "group relative flex items-center gap-1.5 rounded-md border-l-[3px] transition-colors",
        tone.bar,
        tone.soft,
        compact ? "h-6 pl-1.5 pr-1 text-[11px]" : "h-7 pl-2 pr-1.5 text-xs",
      )}
    >
      <span className="min-w-0 flex-1 truncate font-medium text-foreground">{label}</span>
      <span className={cn("shrink-0 tabular-nums font-medium", tone.text, compact && "hidden xl:inline")}>
        {compact ? shortTime(start) : shortRange}
      </span>
      {(onEdit || onDelete) && (
        <div className="absolute inset-y-0 right-0 hidden items-center gap-0.5 rounded-r-md bg-card/95 px-0.5 shadow-sm group-hover:flex">
          {onEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              title={editLabel}
              aria-label={editLabel}
              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title={deleteLabel}
              aria-label={deleteLabel}
              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
