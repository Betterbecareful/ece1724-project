import { LaunchGuide } from "./_components/home/launch-guide";
import { ProductFeed } from "./_components/home/product-feed";
import type { PageParams } from "./_components/pagination";
import styles from "./home.module.css";

export default function Home({ searchParams }: { searchParams: PageParams }) {
  return (
    <>
      <div className={styles.intro}>
        <h1>
          Discover indie products<span>.</span>
        </h1>
        <p>
          Explore apps from independent builders and find opportunities to test
          them or create launch content.
        </p>
      </div>
      <ProductFeed searchParams={searchParams} />
      <LaunchGuide />
    </>
  );
}
