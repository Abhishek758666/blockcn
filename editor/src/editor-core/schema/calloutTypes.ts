export const CALLOUT_TYPES = ["info", "warning", "success", "danger", "note", "custom"] as const;

export type CalloutType = (typeof CALLOUT_TYPES)[number];

export const CALLOUT_ICONS = ["info", "warning", "success", "danger", "note"] as const;

export type CalloutIcon = (typeof CALLOUT_ICONS)[number];

/** GitHub admonition label written for each preset. Custom keeps the emoji quote. */
export const CALLOUT_ADMONITION: Record<Exclude<CalloutType, "custom">, string> = {
  note: "NOTE",
  info: "TIP",
  success: "IMPORTANT",
  warning: "WARNING",
  danger: "CAUTION",
};

const FROM_ADMONITION: Record<string, Exclude<CalloutType, "custom">> = {
  NOTE: "note",
  TIP: "info",
  INFO: "info",
  IMPORTANT: "success",
  SUCCESS: "success",
  WARNING: "warning",
  CAUTION: "danger",
  DANGER: "danger",
};

export const CALLOUT_TYPE_COLOR: Record<Exclude<CalloutType, "custom">, string> = {
  info: "blue",
  warning: "orange",
  success: "green",
  danger: "red",
  note: "gray",
};

export function calloutTypeFromAdmonition(label: string): Exclude<CalloutType, "custom"> | null {
  return FROM_ADMONITION[label.toUpperCase()] ?? null;
}

export function isCalloutType(value: unknown): value is CalloutType {
  return typeof value === "string" && (CALLOUT_TYPES as readonly string[]).includes(value);
}
