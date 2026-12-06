import { accentColor, productAccent } from "@/shared/accent";
import { cn } from "@/shared/classnames";

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/);
  return words.length > 1
    ? words
        .slice(0, 2)
        .map((word) => Array.from(word)[0] ?? "")
        .join("")
    : Array.from(words[0] ?? "").slice(0, 2).join("");
}

/**
 * @param props - Product name for the initials, a stable seed (the product ID) for the colour, and sizing classes.
 * @returns A decorative app-icon tile in the product's accent, the same color its pages use.
 */
export function AppIcon({
  name,
  seed,
  className,
}: {
  name: string;
  seed: string;
  className?: string;
}) {
  const accent = productAccent(seed);
  const from = accentColor(accent, 0.52, 1.2);
  const to = accentColor(accent, 0.42);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-[26%] font-extrabold tracking-[-0.045em] text-white uppercase shadow-[0_1px_0_rgb(255_255_255/35%)_inset,0_6px_14px_-8px_rgb(20_32_43/45%)]",
        className,
      )}
      style={{ backgroundImage: `linear-gradient(160deg, ${from}, ${to})` }}
    >
      <span className="absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(180deg,rgb(255_255_255/20%),transparent)]" />
      <span className="relative">{initialsOf(name)}</span>
    </span>
  );
}
