import * as React from "react";

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/** blockcn mark: Return. */
export function Logo({ size, width = 24, height = 24, ...props }: LogoProps) {
  const w = size ?? width;
  const h = size ?? height;
  const labelled =
    props["aria-label"] != null || props["aria-labelledby"] != null || props.role === "img";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={w}
      height={h}
      fill="none"
      aria-hidden={labelled ? undefined : true}
      {...props}
    >
      <path fill="var(--brand)" fillRule="evenodd" d="M28 16H148a64 64 0 0 1 49 105A66 66 0 0 1 154 240H28L82 186H154a14 14 0 0 0 0-28H28V16ZM82 70V104H140a17 17 0 0 0 0-34Z" />
    </svg>
  );
}
