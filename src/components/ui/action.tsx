import type { ComponentProps, ComponentPropsWithRef } from "react";
import Link from "next/link";
import { cn } from "@/shared/classnames";
import { Icon } from "./icon";
import styles from "./action.module.css";

type ActionVariant = "primary" | "outline" | "quiet";
type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: ActionVariant;
};
type ActionLinkProps = ComponentProps<typeof Link> & {
  variant?: ActionVariant | "inline";
  arrow?: "left" | "right";
};

/**
 * @param props - Native button attributes and an optional visual variant.
 * @returns A button with shared press feedback. Set type to submit for forms.
 */
export function Button({
  variant = "primary",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      data-slot="action"
      className={cn(styles.control, styles[variant], className)}
    />
  );
}

/**
 * @param props - Next.js link attributes, a visual variant, and an optional directional arrow.
 * @returns A navigable link with the same feedback as other actions.
 */
export function ActionLink({
  variant = "primary",
  arrow,
  className,
  children,
  ...props
}: ActionLinkProps) {
  return (
    <Link
      {...props}
      data-slot="action"
      className={cn(
        variant !== "inline" && styles.control,
        styles[variant],
        className,
      )}
    >
      {arrow === "left" && (
        <Icon name="arrowLeft" size={17} className={styles.arrowLeft} />
      )}
      {children}
      {arrow === "right" && (
        <Icon name="arrowRight" size={18} className={styles.arrowRight} />
      )}
    </Link>
  );
}
