import { LaunchFlow } from "./_components/home/launch-flow";
import { LaunchGuide } from "./_components/home/launch-guide";
import { ProductFeed } from "./_components/home/product-feed";
import type { PageParams } from "./_components/pagination";

/**
 * The product feed leads the page. From the `md` breakpoint the launch walkthrough
 * sits beside or under the introduction; on phones it follows the feed instead.
 */
export default function Home({ searchParams }: { searchParams: PageParams }) {
  return (
    <div className="grid gap-y-[clamp(1.75rem,4vw,2.75rem)] lg:grid-cols-12 lg:gap-x-10">
      <div className="order-1 lg:col-span-5 lg:self-center">
        <h1 className="text-[clamp(2.25rem,4.4vw,3.125rem)] leading-[1.06] font-[640] tracking-[-0.035em] text-balance">
          Indie apps looking for testers and creators
        </h1>
        <p className="mt-3.5 max-w-[46ch] text-[1.0625rem] text-muted-foreground">
          Explore apps from independent builders and find opportunities to test
          them or create launch content.
        </p>
      </div>
      <div className="order-3 md:order-2 lg:col-span-7">
        <LaunchFlow />
      </div>
      <div className="order-2 md:order-3 lg:col-span-12">
        <ProductFeed searchParams={searchParams} />
      </div>
      <div className="order-4 lg:col-span-12">
        <LaunchGuide />
      </div>
    </div>
  );
}
