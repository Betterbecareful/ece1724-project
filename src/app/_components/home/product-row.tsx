import { ActionLink } from "@/components/ui/action";
import type { DiscoverableProduct } from "@/features/recruitment/product-feed";
import styles from "./product-row.module.css";

const actions = {
  beta: "Beta campaigns",
  ugc: "UGC campaigns",
};

/**
 * @param props - Public product summary with the types of campaigns currently recruiting.
 * @returns A product row whose action links apply both the product and campaign-type filters.
 */
export function ProductRow({ product }: { product: DiscoverableProduct }) {
  const words = product.name.trim().split(/\s+/);
  const initials =
    words.length > 1
      ? words
          .slice(0, 2)
          .map((word) => Array.from(word)[0] ?? "")
          .join("")
      : Array.from(words[0]).slice(0, 2).join("");

  return (
    <li className={styles.row}>
      <span className={styles.monogram} aria-hidden="true">
        {initials}
      </span>
      <div className={styles.summary}>
        <h3>{product.name}</h3>
        {product.description && <p>{product.description}</p>}
        <ul className="tag-list" aria-label="Platforms and categories">
          {[...new Set([...product.platforms, ...product.categories])].map(
            (tag) => (
              <li className="tag" key={tag}>
                {tag}
              </li>
            ),
          )}
        </ul>
      </div>
      <div className={styles.actions}>
        {product.opportunities.map((type) => (
          <ActionLink
            key={type}
            className={styles.action}
            variant="outline"
            arrow="right"
            href={{
              pathname: "/campaigns",
              query: { type, product: product.id },
            }}
          >
            {actions[type]}
            <span className="sr-only"> for {product.name}</span>
          </ActionLink>
        ))}
      </div>
    </li>
  );
}
