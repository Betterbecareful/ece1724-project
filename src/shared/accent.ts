import type { CSSProperties } from "react";

/**
 * Accent hues for products, as OKLCH hue and chroma. The theme derives every
 * accent shade from these two numbers at fixed lightness, so white text on the
 * accent and accent text on its tint keep WCAG AA contrast for each entry. The
 * first entry is the LaunchBridge green used outside product pages.
 */
const accents = [
  { hue: 174, chroma: 0.07 },
  { hue: 252, chroma: 0.1 },
  { hue: 292, chroma: 0.11 },
  { hue: 345, chroma: 0.11 },
  { hue: 28, chroma: 0.11 },
  { hue: 62, chroma: 0.09 },
  { hue: 128, chroma: 0.09 },
  { hue: 215, chroma: 0.07 },
] as const;

export type Accent = (typeof accents)[number];

function hash(text: string) {
  let value = 0;
  for (const char of text) value = (value * 31 + char.codePointAt(0)!) >>> 0;
  return value;
}

/** @returns The accent for a product. The same seed, the product ID, always gives the same accent. */
export function productAccent(seed: string): Accent {
  return accents[hash(seed) % accents.length];
}

/** @returns An OKLCH color in the accent's hue at the given lightness, with its chroma scaled. */
export function accentColor(
  { hue, chroma }: Accent,
  lightness: number,
  chromaScale = 1,
) {
  return `oklch(${lightness} ${(chroma * chromaScale).toFixed(3)} ${hue})`;
}

/**
 * Spread onto an element to recolor the primary, accent, and secondary theme
 * tokens inside it with the product's accent.
 * @param seed - The product ID.
 */
export function accentProps(seed: string) {
  const { hue, chroma } = productAccent(seed);
  return {
    "data-accent": "",
    style: {
      "--brand-hue": String(hue),
      "--brand-chroma": String(chroma),
    } as CSSProperties,
  };
}
