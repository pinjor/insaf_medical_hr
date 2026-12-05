import * as React from "react";
import { Search, X, Mic, MicOff, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Runs when the user presses Enter, and with "" when the field is cleared. */
  onSearch: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  /** Optional voice search button. */
  voice?: { listening: boolean; onToggle: () => void; title?: string };
  autoFocus?: boolean;
}

/**
 * Search field that searches on Enter.
 * Shows a search icon, a clear button and an Enter hint while typing.
 */
export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ value, onChange, onSearch, placeholder, className, inputClassName, voice, autoFocus }, ref) => {
    const [focused, setFocused] = React.useState(false);
    const hasValue = value.trim().length > 0;

    return (
      <div className={cn("relative w-full", className)}>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={ref}
          type="search"
          enterKeyHint="search"
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSearch(value.trim());
            } else if (e.key === "Escape" && value) {
              e.preventDefault();
              onChange("");
              onSearch("");
            }
          }}
          className={cn(
            "flex h-9 w-full rounded-lg border border-input bg-card pl-9 text-sm shadow-sm transition-colors",
            "placeholder:text-muted-foreground/80 hover:border-primary/30",
            "focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-ring/15",
            "[&::-webkit-search-cancel-button]:hidden",
            voice ? "pr-[5.5rem]" : "pr-16",
            inputClassName,
          )}
        />
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {hasValue && focused && (
            <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
              <CornerDownLeft className="h-3 w-3" />
              Enter
            </kbd>
          )}
          {hasValue && (
            <button
              type="button"
              aria-label="Clear search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange("");
                onSearch("");
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {voice && (
            <button
              type="button"
              onClick={voice.onToggle}
              title={voice.title}
              aria-label={voice.title || "Voice search"}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                voice.listening
                  ? "bg-destructive text-destructive-foreground animate-pulse"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
    );
  },
);
SearchInput.displayName = "SearchInput";
