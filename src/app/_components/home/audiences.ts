/** Audience copy and real campaign destinations shared by the cards and launch graphic. */
export const audiences = [
  {
    id: "early",
    title: "Early users",
    description: "Try a new product and see how it fits into their day.",
    icon: "people",
    tone: "neutral",
  },
  {
    id: "beta",
    title: "Beta testers",
    description: "Follow a test brief and report what works and what breaks.",
    icon: "flask",
    tone: "green",
    href: "/campaigns?type=beta",
    action: "Explore beta campaigns",
  },
  {
    id: "ugc",
    title: "UGC creators",
    description: "Make demos and reviews that introduce a product to their audience.",
    icon: "video",
    tone: "orange",
    href: "/campaigns?type=ugc",
    action: "Explore UGC campaigns",
  },
] as const;

export type Audience = (typeof audiences)[number];
