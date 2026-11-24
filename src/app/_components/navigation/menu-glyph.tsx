import { Icon } from "@/components/ui/icon";
import styles from "./navigation.module.css";

/**
 * @param props - The disclosure state and whether it came from a pointer press.
 * @returns A decorative menu/close icon pair with matching dimensions.
 */
export function MenuGlyph({
  open,
  animate,
}: {
  open: boolean;
  animate: boolean;
}) {
  return (
    <span className={styles.menuGlyph} data-open={open} data-animate={animate}>
      <Icon name="menu" size={18} className={styles.menuIcon} />
      <Icon name="close" size={18} className={styles.closeIcon} />
    </span>
  );
}
