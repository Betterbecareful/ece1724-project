import { useId } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/shared/classnames";
import { audiences } from "./audiences";

const connections = {
  early: {
    start: 165,
    top: 55,
    path: "M230 165C282 165 282 84 346 84",
    tone: "green",
  },
  beta: { start: 187, top: 158, path: "M230 187h116", tone: "green" },
  ugc: {
    start: 209,
    top: 261,
    path: "M230 209c52 0 52 81 116 81",
    tone: "orange",
  },
} as const;

const tones = {
  green:
    "[--network-line:#17594a] [--network-strong:#104635] [--node-surface:#fff] [--highlight-surface:var(--brand-tint)] [--node-border:#a5c1af]",
  orange:
    "[--network-line:#a14c28] [--network-strong:#8a3f23] [--node-surface:#fff7ef] [--highlight-surface:var(--flare-tint)] [--node-border:#dcb196]",
};

/** `--on` is 1 while the matching link in the surrounding `group/guide` is hovered or keyboard-focused. */
const active = {
  early: "",
  beta: "group-has-[[data-audience-preview=beta]:hover]/guide:[--on:1] group-has-[[data-audience-preview=beta]:focus-visible]/guide:[--on:1]",
  ugc: "group-has-[[data-audience-preview=ugc]:hover]/guide:[--on:1] group-has-[[data-audience-preview=ugc]:focus-visible]/guide:[--on:1]",
};

/** `--dim` is 1 for a connector while the link of a different audience is hovered. */
const dimmed = {
  early: "group-has-[[data-audience-preview]:hover]/guide:[--dim:1]",
  beta: "group-has-[[data-audience-preview=ugc]:hover]/guide:[--dim:1]",
  ugc: "group-has-[[data-audience-preview=beta]:hover]/guide:[--dim:1]",
};

const feedback =
  "duration-[180ms] ease-soft motion-reduce:transition-none";
const scaled = "origin-center [transform-box:fill-box] transition-[scale]";

function ProductTile() {
  return (
    <g>
      <rect
        x="57"
        y="126"
        width="177"
        height="136"
        rx="19"
        fill="#17594a"
        opacity=".11"
      />
      <rect
        x="53"
        y="118"
        width="177"
        height="136"
        rx="19"
        fill="#fff"
        stroke="#a5c1af"
        strokeWidth="1.5"
      />
      <path d="M53 147h177" stroke="#d7e2d7" strokeWidth="1.5" />
      {[70, 80, 90].map((x) => (
        <circle
          key={x}
          cx={x}
          cy="133"
          r="2.5"
          fill={x === 70 ? "#d77a4c" : "#a5c1af"}
        />
      ))}
      <image
        href="/brand/launchbridge-mark.svg"
        x="112"
        y="163"
        width="59"
        height="59"
      />
      <path
        d="M126 236h31"
        stroke="#c6d6cb"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * @returns A decorative launch diagram with SVG paths and audience nodes that respond to the corresponding card links.
 */
export function LaunchNetwork() {
  const dots = useId();

  return (
    <svg
      className="block h-auto w-full"
      aria-hidden="true"
      focusable="false"
      width="500"
      height="374"
      viewBox="0 0 500 374"
      fill="none"
    >
      <defs>
        <pattern id={dots} width="19" height="19" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#17594a" opacity=".18" />
        </pattern>
      </defs>
      <rect
        x="1"
        y="1"
        width="498"
        height="372"
        rx="24"
        fill="#e8efe8"
        stroke="#d7e2d7"
        strokeWidth="2"
      />
      <rect
        x="16"
        y="16"
        width="468"
        height="342"
        rx="16"
        fill={`url(#${dots})`}
      />
      {[132, 164].map((radius) => (
        <circle
          key={radius}
          cx="252"
          cy="187"
          r={radius}
          stroke="#17594a"
          strokeOpacity=".095"
        />
      ))}
      {audiences.map(({ id }) => {
        const { path, tone } = connections[id];

        return (
          <g
            className={cn(
              tones[tone],
              active[id],
              dimmed[id],
              "opacity-[calc(1-0.55*var(--dim,0))] transition-opacity",
              feedback,
            )}
            key={id}
          >
            <path
              className="stroke-[color:var(--network-line)]"
              d={path}
              strokeWidth="2"
              strokeDasharray="4 7"
              strokeLinecap="round"
            />
            <path
              className="stroke-[color:var(--network-strong)] opacity-[var(--on,0)] transition-[stroke-dashoffset,opacity] duration-[320ms] ease-soft [stroke-dasharray:1] [stroke-dashoffset:calc(1-var(--on,0))] motion-reduce:transition-none"
              d={path}
              pathLength="1"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        );
      })}
      <ProductTile />
      {audiences.map(({ id, icon }) => {
        const { start, top, tone } = connections[id];

        return (
          <g
            className={cn(
              tones[tone],
              active[id],
              "text-[color:var(--network-line)]",
            )}
            key={id}
          >
            <circle
              className={cn(
                "scale-[calc(1+0.25*var(--on,0))] stroke-[color:var(--network-line)]",
                scaled,
                feedback,
              )}
              cx="230"
              cy={start}
              r="4"
              fill="#fff"
              strokeWidth="2"
            />
            <g transform={`translate(346 ${top})`}>
              <g
                className={cn(
                  "scale-[calc(1+0.06*var(--on,0))]",
                  scaled,
                  feedback,
                )}
              >
                <rect
                  className={cn(
                    "translate-y-[calc(2px*var(--on,0))] fill-[var(--network-line)] opacity-[0.09] transition-[translate]",
                    feedback,
                  )}
                  x="3"
                  y="5"
                  width="87"
                  height="58"
                  rx="15"
                />
                <rect
                  className={cn(
                    "fill-[color-mix(in_srgb,var(--highlight-surface)_calc(var(--on,0)*100%),var(--node-surface))] stroke-[color:color-mix(in_srgb,var(--network-strong)_calc(var(--on,0)*100%),var(--node-border))] transition-[fill,stroke]",
                    feedback,
                  )}
                  width="87"
                  height="58"
                  rx="15"
                  strokeWidth="1.5"
                />
                <g transform="translate(28 13)">
                  <Icon name={icon} size={32} />
                </g>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
