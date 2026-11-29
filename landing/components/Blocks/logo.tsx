import * as React from "react";

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/** blockcn mark: three rounded blocks (top-left, top-right, bottom bar). */
export function Logo({ size, width = 24, height = 24, ...props }: LogoProps) {
  const w = size ?? width;
  const h = size ?? height;
  const labelled =
    props["aria-label"] != null || props["aria-labelledby"] != null || props.role === "img";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={w}
      height={h}
      fill="none"
      aria-hidden={labelled ? undefined : true}
      {...props}
    >
      <rect x="2" y="2" width="9" height="9" rx="2.5" fill="var(--primary)" />
      <rect x="13" y="2" width="9" height="9" rx="2.5" fill="var(--primary)" opacity="0.55" />
      <rect x="2" y="13" width="20" height="9" rx="2.5" fill="var(--primary)" opacity="0.3" />
    </svg>
  );
}
