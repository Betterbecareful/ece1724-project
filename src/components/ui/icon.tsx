import type { ReactNode } from "react";

const glyphs = {
  arrowRight: <path d="M4 12h15m-6-6 6 6-6 6" />,
  arrowLeft: <path d="M20 12H5m6-6-6 6 6 6" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m4 9v-2a4 4 0 0 0-3-3.9" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3h6m-5 0v6l-5.2 8.5A2.3 2.3 0 0 0 6.7 21h10.6a2.3 2.3 0 0 0 1.9-3.5L14 9V3M7 15h10" />
      <path d="M11 18h.01" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="m16 10 5-3v10l-5-3" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="14" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12a23 23 0 0 0 18 0m-9 1v2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18m-13 5h.01m4 0h.01m4 0h.01" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  sliders: <path d="M4 7h5m4 0h7M4 17h8m4 0h4M9 4v6m7 4v6" />,
  document: (
    <>
      <path d="M6 3h8l4 4v14H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v5h4M8 12h7m-7 4h7" />
    </>
  ),
} satisfies Record<string, ReactNode>;

/**
 * Render an original line icon next to a visible label.
 * @param props - Icon name, optional square size in CSS pixels, and optional styling class.
 * @returns A decorative SVG excluded from the accessibility tree.
 */
export function Icon({
  name,
  size = 20,
  className,
}: {
  name: keyof typeof glyphs;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[name]}
    </svg>
  );
}
