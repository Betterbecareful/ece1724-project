# LaunchBridge layout design

A review of seven desktop and mobile screenshots identified unclear audience descriptions, similar-looking campaign rows, and hard-to-spot workflow statuses. The mobile header used three rows before the first heading.

The revised layout uses a warm paper background, white content panels, deep green actions, and a soft orange accent. DM Sans remains the typeface. The desktop container is 1120 px wide with 24 px gutters. Controls have a 44 px minimum height. A compact menu replaces the desktop links below 768 px.

| Screen | Layout |
| --- | --- |
| Home | A short introduction leads into a product feed with platform and category filters. Each row shows a product name, summary, and links to its recruiting campaigns. The audience guide and network SVG follow the feed. |
| Campaigns | Aligned filters sit above the result count and listing. Campaign type, platform, availability, and application deadline are visible on each applicable row. |
| Contributors | Name, platform, and interests sit together. A letter avatar identifies the record without implying that a profile photo exists. |
| Sign in and sign up | A centered form panel keeps validation feedback with the form and places the alternate account action beneath it. |
| Workspace | Accepted collaborations show campaign type and a labeled status. Each row links to its brief. Workspace navigation appears after sign-in. |
| Collaboration | A back link, title, and status sit above the brief and a details panel. The panels stack on small screens. |

The bridge mark, launch network illustration, and line icons are SVGs. The illustration shows one product linking to the three audiences. It is decorative because the adjacent text already explains the relationship.

The feed reads products with at least one public campaign that has time and capacity remaining. Beta and UGC actions open the matching campaign type for that product. The early-user guide describes the audience while its enrollment flow is still open in the proposal. The brief view uses the stored campaign type and participant access rule.

## Motion and component structure

The motion design was revised after the homepage shifted to a product feed. Each product links to its available campaigns. The layout takes its product-first hierarchy from [Product Hunt](https://www.producthunt.com/).

| Before | After | Why |
| --- | --- | --- |
| The home illustration sat above discovery. | `LaunchGuide` displays the artwork below `ProductFeed`. On desktop, hovering over its Beta or UGC link draws the corresponding path in 320 ms. Keyboard focus highlights it immediately. | The relationship is visible when someone explores the guide, and the product list leads the page. |
| Form submissions navigated through a native GET. | `FilterPanel` shows the real loading state during client navigation. `ResultCount` announces results and briefly highlights a changed count after the server returns. Native GET remains available before hydration. | Users get feedback even when the request takes time. |
| Action feedback and menu layout lived in global CSS. | `Button`, `ActionLink`, and the navigation components keep their styles in CSS Modules. Pointer activation opens the menu with a 180 ms entrance. Escape, outside press, and route selection dismiss it immediately. | The same action feedback can be reused, and closing the menu immediately removes its hidden links from the tab order. |
| Workspace rows used a background change on hover. | `WorkspaceRow` owns its press, hover, and keyboard focus feedback. The status badge and brief stay readable in place. | Motion identifies the link to the private brief. |

Product rows expose their own campaign links. Campaign and contributor rows stay static. Reduced-motion preferences disable movement and faded loading effects while preserving labels, focus rings, and real navigation. The routes compose components and call their feature queries. The individual elements live beside their styles and document their inputs and outputs in TSDoc.
