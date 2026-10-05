import type { SVGProps } from "react";

/**
 * Hand-drawn brand icon set. The grip glyph doubles as blockcn's wordmark
 * icon and recurs through the page as the "wildcard" motif — see CLAUDE.md
 * Vibe Spec ("Manuscript Blueprint").
 */

export function GripIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      {[7, 12, 17].flatMap((cy) =>
        [8, 16].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.6" fill="currentColor" />)
      )}
    </svg>
  );
}

export function SlashIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" {...props}>
      <path d="M15.5 4.5 8.5 19.5" />
    </svg>
  );
}

export function TableIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M3.5 15h17M10 4.5v15" />
    </svg>
  );
}

export function MediaStackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" {...props}>
      <rect x="3.5" y="3.5" width="14" height="12" rx="1.6" />
      <path d="m5.5 12.5 3.4-3.8 2.8 2.8 2.2-2.4 3.1 3.4" strokeLinecap="round" />
      <circle cx="7.5" cy="7" r="1.1" fill="currentColor" stroke="none" />
      <path d="M20.5 8v10a1.6 1.6 0 0 1-1.6 1.6H7" strokeLinecap="round" />
    </svg>
  );
}

export function WhiteboardIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3.5" y="4.5" width="17" height="12" rx="1.6" />
      <path d="M8 21h8M12 16.5V21" />
      <path d="M6.5 12c1.4-2.4 2.9-2.4 4.2 0s2.8 2.4 4.2 0 2.9-2.4 4.2 0" />
    </svg>
  );
}

export function ExportIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4.5 15v3.6A1.9 1.9 0 0 0 6.4 20.5h11.2a1.9 1.9 0 0 0 1.9-1.9V15" />
    </svg>
  );
}

export function FormattingIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M6 5h6.5a3 3 0 0 1 0 6H6z" />
      <path d="M6 11h7.5a3.2 3.2 0 0 1 0 6.4H6z" />
    </svg>
  );
}

export function CheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function CopyIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="1.8" />
      <path d="M15.5 8.5V6a1.9 1.9 0 0 0-1.9-1.9H5.9A1.9 1.9 0 0 0 4 6v7.7a1.9 1.9 0 0 0 1.9 1.9h2.6" />
    </svg>
  );
}

export function FolderCodeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3.5 6.5A1.6 1.6 0 0 1 5.1 5h4l1.6 2h8.2a1.6 1.6 0 0 1 1.6 1.6v9.3a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6z" />
      <path d="m10.2 12-1.9 2 1.9 2M13.8 12l1.9 2-1.9 2" />
    </svg>
  );
}
