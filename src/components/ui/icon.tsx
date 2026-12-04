import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CalendarDays,
  FileText,
  FlaskConical,
  Lock,
  Menu,
  SlidersHorizontal,
  Users,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";

const glyphs = {
  arrowRight: ArrowRight,
  arrowLeft: ArrowLeft,
  people: Users,
  flask: FlaskConical,
  video: Video,
  briefcase: Briefcase,
  lock: Lock,
  calendar: CalendarDays,
  menu: Menu,
  close: X,
  sliders: SlidersHorizontal,
  document: FileText,
} satisfies Record<string, LucideIcon>;

/**
 * Render a lucide line icon by the name this project already uses for it.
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
  const Glyph = glyphs[name];
  return (
    <Glyph
      aria-hidden="true"
      focusable="false"
      className={className}
      size={size}
      strokeWidth={1.65}
    />
  );
}
