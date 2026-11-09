# UGC Collaboration Platform

**ECE1724 Project Proposal**

**Team:** Chengqi Li, Siddharth Joshi, Hassan Sohail

## 1. Motivation

We want to build a platform that connects independent developers and product founders with UGC creators who make promotional content. Founders can post what they need, and creators can apply for work that suits their interests and experience.

The idea comes from Chengqi's experience building an iOS app and looking for ways to promote it. Finding a creator is only part of the task. The founder also needs to explain the product, agree on the content and price, receive the files, and request changes. Handling these steps through separate messages and file links makes it easy to lose track of the work.

Our platform will keep the campaign brief, applications, files, and feedback in one place. It is intended for small product teams and individual creators who want a straightforward way to arrange a collaboration.

## 2. Objectives, Architecture, and Key Features

### Main features

Founders will create campaigns with a product description, website link, content requirements, budget, and deadline. Creators will have profiles and portfolios, browse campaigns, and apply with a short proposal and price.

The founder will choose one creator for each campaign. A collaboration page will show the agreed requirements and let the creator upload deliverables. The founder can leave feedback, request a revision, or accept the work. Previous submissions will remain available so both people can see what changed.

The first version will cover this process from posting a campaign to accepting the content. Payments and real-time chat will be left for later.

### Architecture

We plan to use Next.js App Router with TypeScript for the frontend and server code, Tailwind CSS for styling, and shadcn/ui for components. Keeping the frontend and backend in one application will make it easier for the three of us to share types and integrate our work.

Server Components will load page data. Client Components will handle forms and uploads. Server Actions will handle operations such as publishing a campaign, applying, and reviewing a submission. Route Handlers will handle authentication and file requests.

PostgreSQL and Prisma will store users, profiles, campaigns, applications, collaborations, submissions, and file metadata. A campaign belongs to a founder and has multiple applications. A selected application creates one collaboration, which can have several submission versions. Database constraints will prevent duplicate applications and more than one selected creator per campaign. Creator selection and collaboration creation will happen in the same transaction.

Files will be stored in DigitalOcean Spaces. The database will hold each file's storage key, owner, and related campaign or submission. For example, submitting work will upload the file to Spaces, save its metadata, and show the new submission on the collaboration page. Private files will only be accessible to the participants.

### Advanced features

1. **Authentication and authorization:** Better Auth will provide registration, login, and sessions. Founders can edit their own campaigns and review applicants. Creators can manage their own profiles and submissions. These permissions will be checked on the server.
2. **Image processing:** We will use sharp to resize portfolio images and campaign covers into thumbnails and larger previews. This will make image sizes consistent across listings and reduce the amount of image data loaded by the browser.

The main pages will be campaign listings, campaign details, creator profiles, and a collaboration dashboard. They will work on phones and desktop screens. Forms will show validation errors, upload progress, and clear submission status.

To keep the project manageable, we will first make one founder and one creator complete the whole process. We will check file access, duplicate applications, revision requests, and image processing using separate accounts. Cloud storage and image processing will be tried early because other features depend on them.

## 3. Project Plan and Team Responsibilities

Our proposed division of work is:

| Member | Responsibilities |
| --- | --- |
| Chengqi Li | Founder profiles, campaign publishing, applicant review, creator selection, and acceptance |
| Siddharth Joshi | Creator profiles, portfolios, campaign browsing, applications, and submission history |
| Hassan Sohail | Authentication, cloud storage, shared upload components, and image processing |

We will agree on the database schema and shared interfaces before building the separate pages. Each member will connect their pages to the server and database. We will use short branches and review each other's changes before merging.

| Dates | Planned work |
| --- | --- |
| November 9–15 | Set up accounts, database, and storage; connect campaign publishing, applications, and creator selection |
| November 16–22 | Add submissions, feedback, revisions, image processing, and access checks |
| November 23–26 | Test the complete process, fix issues, and prepare the introduction, slides, and live demo |
| November 27–December 6 | Finish remaining work and prepare the final report, AI record, and demo video |

The main risk is spending too much time on separate features before connecting them. We will integrate the campaign-to-collaboration process first. If time becomes tight, we will reduce extra filters and dashboard details while keeping the main process working.

## 4. Initial Team Reasoning and AI-Assisted Exploration

### 4.1 Initial team reasoning

The starting idea was to connect product founders with UGC creators for paid collaborations, based on Chengqi's experience promoting an app.

[To add: the team's initial technical ideas and questions from its discussion before substantial AI assistance.]

### 4.2 Exploration and evaluation

AI was used to explore the technology stack, organize the proposed features and responsibilities, and help write this draft.

[To add: one specific AI suggestion the team checked, changed, or rejected, and the reason for that decision.]
