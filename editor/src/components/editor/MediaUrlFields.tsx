import { useId } from "react";
import { Button } from "@/components/editor/ui/button";
import { Input } from "@/components/editor/ui/input";
import { validateMediaUrl, type MediaKind } from "@/lib/mediaUrl";

interface MediaUrlFieldsProps {
  value: string;
  error: string | null;
  placeholder: string;
  submitLabel: string;
  kind: MediaKind;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

/** Shared URL field + type-specific error used by media embed popovers. */
export function MediaUrlFields({
  value,
  error,
  placeholder,
  submitLabel,
  kind,
  onChange,
  onSubmit,
}: MediaUrlFieldsProps) {
  const errorId = useId();
  const canSubmit = validateMediaUrl(kind, value).ok;

  return (
    <div className="flex flex-col gap-2">
      <Input
        autoFocus
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (canSubmit) onSubmit();
          }
        }}
      />
      {error ? (
        <p id={errorId} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Button size="sm" onClick={onSubmit} disabled={!canSubmit}>
        {submitLabel}
      </Button>
    </div>
  );
}
