import { ActionLink } from "@/components/ui/action";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import type { DiscoverableProduct } from "@/features/recruitment/product-feed";
import { accentProps } from "@/shared/accent";
import { cn } from "@/shared/classnames";
import { listingRow } from "../listing";
import { AppIcon } from "./app-icon";

const actions = {
  beta: "Beta campaigns",
  ugc: "UGC campaigns",
};

/**
 * @param props - Public product summary with the types of campaigns currently recruiting.
 * @returns A product row whose action links apply both the product and campaign-type filters.
 */
export function ProductRow({ product }: { product: DiscoverableProduct }) {
  return (
    <li
      {...accentProps(product.id)}
      className="border-l-[3px] border-l-transparent bg-card transition-colors duration-[180ms] focus-within:border-l-primary hover:border-l-primary motion-reduce:transition-none">
      <Item className={cn(listingRow, "items-start gap-3 md:gap-4")}>
        <ItemMedia>
          <AppIcon
            name={product.name}
            seed={product.id}
            className="size-11 text-base md:size-14 md:text-[1.18rem]"
          />
        </ItemMedia>
        <ItemContent className="min-w-0 gap-1.5 max-md:self-center">
          <ItemTitle>
            <h3 className="wrap-anywhere">{product.name}</h3>
          </ItemTitle>
          {product.description && (
            <ItemDescription className="text-base wrap-anywhere">
              {product.description}
            </ItemDescription>
          )}
          <ul
            className="flex flex-wrap items-center gap-x-2 text-[0.86rem] font-medium text-muted-foreground [&>li+li]:before:mr-2 [&>li+li]:before:text-[#a5aaa2] [&>li+li]:before:content-['·']"
            aria-label="Platforms and categories"
          >
            {[...new Set([...product.platforms, ...product.categories])].map(
              (tag) => (
                <li key={tag}>{tag}</li>
              ),
            )}
          </ul>
        </ItemContent>
        <ItemActions className="flex-col items-stretch max-md:basis-full">
          {product.opportunities.map((type) => (
            <ActionLink
              key={type}
              className="justify-between text-[0.86rem]"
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
        </ItemActions>
      </Item>
    </li>
  );
}
