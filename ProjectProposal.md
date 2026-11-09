# LaunchBridge

**A collaboration platform for indie app builders, UGC creators, and beta testers**

**Course:** ECE1724 Advanced Web Development, Fall 2026

**Team:** 

Chengqi Li - 1008633007

Siddharth Joshi - 1012878986

Hassan Sohail - 1008225733

## 1. Motivation

Many app builders struggle to find testers, engaged early users, and effective promotion channels. Builders need feedback to improve their apps and content that helps people understand what their products do. UGC creators and beta testers can help, but finding suitable opportunities and arranging the work often involves separate community posts, messages, and file links.

LaunchBridge will connect independent developers and small product teams with these contributors. Builders will post campaigns for promotional content or beta testing. Contributors will apply, submit their work, and receive feedback through the same platform.

LaunchBridge will keep campaign requirements, applications, submissions, and feedback together so both sides can track the work.

## 2. Objectives, Architecture, and Key Features

### Main features and scope

Builders will add a product and create either a UGC campaign or a beta-testing campaign. Each campaign will specify the app platform, requirements, deadline, available slots, and any compensation terms. The initial version will support one creator per UGC campaign and several testers per beta-testing campaign.

Contributors will create profiles showing their interests, supported platforms, and portfolio samples. They will browse campaigns by type, platform, and category, then apply with a short pitch and a quotation where relevant.

Accepting an application will open a private collaboration. For UGC work, the contributor can submit a content link and preview images. For beta testing, the submission can contain a written report and screenshots. The builder can request changes or approve the work. Both participants will see earlier submissions and feedback.

The two campaign types will share the same application and review process, with different brief and submission fields. Payments will be handled outside the platform. The first version will not include a social feed, real-time chat, automated matching, video hosting, or growth analytics.

### Architecture and data flow

We will use Next.js App Router with TypeScript for the frontend and server code, Tailwind CSS for styling, and shadcn/ui for components. A single TypeScript codebase will let us share types and integrate our features more easily.

Server Components will load campaign listings and authorized dashboard data. Client Components will handle forms, filters, and upload progress. Server Actions will validate inputs and perform operations such as applying, accepting an applicant, and reviewing work. Route Handlers will handle authentication and file requests. Better Auth will manage sessions, and Zod will validate submitted data.

PostgreSQL will store the following records:

| Record | Main relationships and purpose |
| --- | --- |
| User and Profile | Account, builder or contributor role, specialties, and portfolio |
| Product | App details and its builder |
| Campaign | Product, campaign type, requirements, deadline, capacity, and status |
| Application | Campaign, contributor, pitch, quotation, and decision |
| Collaboration | Accepted application, participants, and agreed requirements |
| Submission and Review | Collaboration, submission version, feedback, and review decision |
| Asset | File owner, storage key, file metadata, and related profile or submission |

A unique campaign–contributor pair will prevent duplicate applications, and each application can create only one collaboration. Accepting an applicant will use a database transaction that locks the campaign row, checks the available slots, and records the collaboration together with the application decision. All acceptance requests will use this process to prevent overbooking. The collaboration will retain the agreed requirements if the campaign is edited later.

Files will be stored in DigitalOcean Spaces, with their metadata and record associations in PostgreSQL. An upload request will check the user's permission, validate the file, store it in Spaces, and save its metadata. The collaboration page will then display the new submission. Download requests will check access before issuing a temporary link to a private file. Failed uploads will show an error rather than a completed submission.

### Advanced features

1. **Authentication and authorization.** Better Auth will provide registration, sign-in, and sessions. Server-side checks will restrict campaign management to its builder and private submissions to the collaboration participants. Only an accepted contributor can submit work, and only the builder can approve it.
2. **Image processing.** Portfolio images and submission screenshots will have a 5 MB upload limit. We will use sharp to decode the image, correct its orientation, and generate a WebP thumbnail. The original image and thumbnail will be stored in Spaces and linked to the same profile or submission. The thumbnail will appear in profiles and submission reviews. Generating these previews provides file processing beyond basic upload and download.

The main screens will be campaign listings, campaign details, contributor profiles, and builder/contributor dashboards. They will support mobile and desktop layouts, labeled forms, validation errors, loading and empty states, upload progress, and clear application and submission status.

We will test both campaign types with separate accounts. Checks will cover duplicate applications, concurrent acceptance of the last available slot, private-file access, revision requests, invalid status changes, and generated thumbnails. We will first connect one complete campaign-to-approval flow before adding extra filters or dashboard details.

## 3. Project Plan and Team Responsibilities

The proposed split follows the three main areas of the application:

| Member | Responsibilities |
| --- | --- |
| Chengqi Li | Products, campaigns, builder dashboard, application decisions, campaign capacity, and builder-facing submission-review controls |
| Siddharth Joshi | Contributor profiles, portfolios, campaign discovery, applications, shared uploads, and image processing |
| Hassan Sohail | Authentication, shared authorization helpers, collaboration pages and state, submission history, server-side review operations, and protected file access |

Each member will implement the UI, server logic, data rules, and checks for their area. Siddharth will provide the shared upload and image-processing functions, and Hassan will connect them to private submissions and access checks. Chengqi's review controls will call Hassan's shared review operations. We will agree on the schema, state names, and shared interfaces before working separately, then merge small changes through reviewed pull requests.

| Dates | Planned work |
| --- | --- |
| November 9–15 | Agree on schema and interfaces; set up accounts, database, and storage; connect campaign creation, applications, and acceptance |
| November 16–22 | Add submissions, review history, revisions, image processing, and access checks; test both campaign types |
| November 23–26 | Fix integration issues, check responsive layouts, and prepare the introduction, slides, and live demo |
| November 27–December 6 | Complete remaining work and prepare the final report, AI interaction record, and demo video |

Authentication and the database schema are needed before private workflows can be integrated. We will test cloud storage and image processing early so they do not hold up submissions. If time becomes tight, we will reduce optional filters and visual refinements while keeping both campaign types and the required technologies working. A reproducible local demo will be available even if deployment takes longer than expected.

## 4. Initial Team Reasoning and AI-Assisted Exploration

### 4.1 Initial team reasoning

The initial project idea was to connect indie builders with UGC creators. The proposed platform now also supports beta-testing campaigns. To aid the developers in building efficient features based on the feedback of verified testers and users. Moreover, to create a developer friendly environment where various startups and users can test and fund interested projects. The idea steams from the profile and search queries used similarly in websites like Facebook Market place, Kijiji and Producthunt etc. 

We considered using one application and review process for both campaign types, with different fields for promotional content and testing reports. The main open questions were which profile details builders needed to compare contributors, whether automatic recommendations were feasible for the first version, and how campaigns could accept several testers without exceeding their available slots.

### 4.2 Exploration and evaluation

The review identified that basic cloud uploads do not count as advanced file processing, so the proposed design includes generated thumbnails. It also identified a risk of overbooking when accepting several testers at once. The draft addresses this with a database transaction and a campaign-row lock. These choices still need to be implemented and tested.

Our discussion expanded creator profiles to include product specialties, content styles, languages, regions, portfolios, pricing, availability, and usage rights. We considered using these details to recommend creators for each campaign. However, audience demographics, verified reach, and past collaboration results would require additional data and verification. We therefore decided to start with profile browsing and filters, allowing builders to compare contributors themselves, and leave automatic recommendations for later.

### 4.3 AI-Assisted Exploration

We used AI assistance to explore possible features, evaluate technical approaches, and identify risks in our initial LaunchBridge concept. AI suggested expanding the original UGC marketplace to include beta-testing campaigns, allowing developers to receive both promotional content and structured product feedback. We evaluated this idea and adopted a shared campaign workflow to support both contributor types without building separate systems.
AI helped compare a separate frontend/backend architecture with a unified Next.js application. We selected the full-stack Next.js approach to reduce integration overhead for our three-member team. These suggestions were evaluated against our timeline, course requirements, and implementation capacity. The final scope and technical decisions remain the team's responsibility.
