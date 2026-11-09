# [TODO: Project Title]

**Course:** ECE1724 — Advanced Web Development, Fall 2026  
**Team:** Chengqi Li, [TODO: Second member's name], [TODO: Third member's name]  
**Status:** Working draft for team discussion

> Drafting note: This is an incomplete proposal framework. Bracketed items require team decisions. The development schedule below is tentative. Replace all TODOs and remove this note before submitting. Maximum length: 2,000 words.

## 1. Motivation

[TODO: Describe a specific problem and the setting in which it occurs. Explain how users currently handle it and what makes that process difficult.]

Our intended users are [TODO: identify a focused user group]. They need to [TODO: describe their main task or desired outcome]. The project will address this need by [TODO: explain the benefit of the proposed application].

[TODO: Describe a relevant existing approach or product and its limitations for these users. Explain why the proposed improvement is useful, rather than simply listing application features.]

## 2. Objectives, Architecture, and Key Features

### Objectives and core user flow

The application will enable users to [TODO: state the main objective]. The initial scope will cover:

1. [TODO: Core workflow and the observable result for the user.]
2. [TODO: A second core workflow and its result.]
3. [TODO: How users upload, retrieve, or use files within these workflows.]

[TODO: Walk through one end-to-end user journey, from opening the application to completing a meaningful task. Identify the minimum usable outcome and explicitly defer features that are outside this project's scope.]

### Architecture and required technologies

**Architecture choice:** [TODO: Choose Next.js App Router full-stack, or a separate React/Next.js frontend and Express backend. Explain why the choice fits this project and the team's experience.]

| Component | Planned technology | Responsibility |
| --- | --- | --- |
| Frontend | TypeScript, React or Next.js | [TODO: Main screens and user interactions] |
| Styling and components | Tailwind CSS, shadcn/ui or a similar component library | Responsive layout, reusable controls, and consistent feedback |
| Backend/server | TypeScript; Next.js Server Components and Server Actions, or Express with documented REST APIs | [TODO: Validation, application rules, and data access] |
| Relational database | [TODO: PostgreSQL or SQLite] | [TODO: Persistent application records and relationships] |
| Cloud file storage | [TODO: Choose a provider] | Uploading and downloading files associated with application records |

**Database design:** [TODO: Name the main entities and their relationships, important identifiers or constraints, and how records will be queried or updated. Explain which data belongs in the database and which files belong in cloud storage.]

**Data flow:** [TODO: Trace one important request through the UI, server, database, and cloud storage. Explain how a file's storage key and metadata relate to the relevant database record, how access is checked, and how the UI receives updates or errors.]

**UI/UX:** [TODO: Identify the main screens, navigation, responsive behavior, and important loading, empty, success, and error states.]

### Planned advanced features

Select at least two course-recognized advanced features and explain their integration with the application. Options include authentication/authorization, real-time functionality, non-trivial file processing, advanced shared state management, or meaningful external API/service integration. Basic file upload/download is a core requirement and does not count as an advanced feature.

1. **[TODO: Advanced feature 1]** — [TODO: Its purpose, the planned implementation, and how it connects to the core user flow and other components.]
2. **[TODO: Advanced feature 2]** — [TODO: Its purpose, the planned implementation, and how it connects to the core user flow and other components.]

### Feasibility and design decisions

[TODO: Explain why the proposed scope is achievable for three people before the course deadlines. Justify the important design choices and discuss relevant alternatives, tradeoffs, assumptions, and technical risks. Identify an optional feature that could be deferred without weakening the core application.]

## 3. Project Plan and Team Responsibilities

The following schedule is a starting point for team review. All core requirements must be functional for the presentation, and presentation content must reflect work completed by November 26.

| Dates (2026) | Planned milestone | Completion evidence |
| --- | --- | --- |
| November 9–12 | Confirm scope, architecture, schema, UI structure, and cloud storage setup | Agreed design and an initial integrated application |
| November 13–18 | Implement the main workflows and relational data/file persistence | A working end-to-end user flow |
| November 19–22 | Implement and integrate the advanced features | Demonstrable features connected to the core application |
| November 23–26 | Validate integration, handle important edge cases, and prepare the live demo and slides | Functional core requirements; slides submitted by November 26 |
| November 27–December 6 | Complete remaining advanced work, improve reliability, and finalize documentation and video | Reproducible repository, final report, AI record, and video demo |

| Team member | Initial ownership | Integration responsibility |
| --- | --- | --- |
| Chengqi Li | [TODO: Specific components or workflows] | [TODO: Concrete integration task] |
| [TODO: Member 2] | [TODO: Specific components or workflows] | [TODO: Concrete integration task] |
| [TODO: Member 3] | [TODO: Specific components or workflows] | [TODO: Concrete integration task] |

[TODO: Explain how the team will coordinate, review changes, agree on shared types/API contracts, and integrate work regularly. Describe key dependencies, who owns them, and a realistic fallback for a significant project risk.]

## 4. Initial Team Reasoning and AI-Assisted Exploration

### 4.1 Initial Team Reasoning

This section must reflect the team's actual thinking before substantial AI-assisted ideation or design.

- **Problem framing:** [TODO: What did the team initially believe the problem was, and what would a useful solution need to accomplish?]
- **Initial technical hypotheses:** [TODO: Describe one or two early design or implementation ideas, even if the team later changed them.]
- **Open questions:** [TODO: What scope, technical, feasibility, or integration questions did the team identify as needing investigation?]

### 4.2 Exploration and Evaluation

[TODO: Explain what the team investigated through discussion, course material, official documentation, experiments, or prototypes, and how the results confirmed or changed the design.]

If AI meaningfully influenced the proposal, document one concrete example:

- **Question or decision explored:** [TODO: Specific issue.]
- **AI input:** [TODO: Summarize the relevant suggestion.]
- **Team evaluation:** [TODO: How the team checked its accuracy, applicability, or feasibility.]
- **Decision and reasoning:** [TODO: What the team accepted, adapted, questioned, or rejected, and why.]

If AI did not meaningfully influence the design, state that truthfully and describe the team's investigation and judgment instead. Do not invent prior discussions, experiments, or AI interactions.

