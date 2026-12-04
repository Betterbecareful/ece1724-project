import type { ComponentProps } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/shared/classnames";
import { Button as BaseButton } from "./button";

const variants = {
  primary: "default",
  outline: "outline",
  quiet: "ghost",
  inline: "link",
} as const;

type ActionVariant = keyof typeof variants;
type ButtonProps = Omit<ComponentProps<typeof BaseButton>, "variant"> & {
  variant?: Exclude<ActionVariant, "inline">;
};
type ActionLinkProps = ComponentProps<typeof Link> & {
  variant?: ActionVariant;
  arrow?: "left" | "right";
};

const arrowMotion =
  "transition-transform duration-[180ms] ease-soft motion-reduce:transition-none";

/**
 * @param props - shadcn/ui Button attributes with this project's variant names.
 * @returns The shadcn/ui Button. Set type to submit for forms.
 */
export function Button({
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return <BaseButton {...props} type={type} variant={variants[variant]} />;
}

/**
 * @param props - Next.js link attributes, a visual variant, and an optional directional arrow.
 * @returns A navigable link rendered through the shadcn/ui Button.
 */
export function ActionLink({
  variant = "primary",
  arrow,
  className,
  children,
  ...props
}: ActionLinkProps) {
  return (
    <BaseButton
      asChild
      variant={variants[variant]}
      className={cn(
        "group/action",
        variant === "inline" &&
          "h-auto min-w-0 shrink justify-start gap-1.5 p-0 text-left text-[length:inherit] leading-[inherit] font-[680] tracking-[inherit] whitespace-normal has-[>svg]:px-0",
        className,
      )}
    >
      <Link {...props}>
        {arrow === "left" && (
          <ArrowLeft
            aria-hidden="true"
            className={cn(
              "size-[17px] group-hover/action:-translate-x-[3px]",
              arrowMotion,
            )}
          />
        )}
        {children}
        {arrow === "right" && (
          <ArrowRight
            aria-hidden="true"
            className={cn(
              "size-[18px] group-hover/action:translate-x-[3px]",
              arrowMotion,
            )}
          />
        )}
      </Link>
    </BaseButton>
  );
}
