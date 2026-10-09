import type { SVGProps } from "react";

/** The six-dot drag handle — blockcn's mark. */
export function GripIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      {[7, 12, 17].flatMap((cy) =>
        [8, 16].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.6" fill="currentColor" />),
      )}
    </svg>
  );
}
