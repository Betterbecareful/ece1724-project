import { useId } from "react";
import { Icon } from "@/components/ui/icon";
import { audiences } from "./audiences";
import styles from "./launch-network.module.css";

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
      className={styles.network}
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
            className={styles.connector}
            data-network-part={id}
            data-network-connector=""
            data-tone={tone}
            key={id}
          >
            <path
              className={styles.track}
              d={path}
              strokeWidth="2"
              strokeDasharray="4 7"
              strokeLinecap="round"
            />
            <path
              className={styles.signal}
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
            className={styles.audience}
            data-network-part={id}
            data-tone={tone}
            key={id}
          >
            <circle
              className={styles.port}
              cx="230"
              cy={start}
              r="4"
              fill="#fff"
              strokeWidth="2"
            />
            <g transform={`translate(346 ${top})`}>
              <g className={styles.node}>
                <rect
                  className={styles.nodeShadow}
                  x="3"
                  y="5"
                  width="87"
                  height="58"
                  rx="15"
                />
                <rect
                  className={styles.nodeSurface}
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
