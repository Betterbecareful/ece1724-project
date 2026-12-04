import { Check } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/shared/classnames";
import { AppIcon } from "./app-icon";

/**
 * Every animated part shares the 9 s `lf-part` timing from globals.css, and its
 * `[animation-name:…]` places it on that timeline. The resting styles are the
 * finished state, which is what reduced motion shows.
 */
const part = "lf-part";

const chip =
  "absolute top-0 left-0 inline-flex h-5 items-center gap-1 rounded-full px-2 text-[0.66rem] font-semibold whitespace-nowrap";
/** An empty dashed slot stays visible until its version row arrives, like the applicant slots. */
const versionSlot = "h-6 rounded-md border border-dashed border-[#c9d6ca]";
const versionRow =
  "-m-px flex h-6 items-center gap-1.5 rounded-md bg-[#f3f6f2] px-1.5 text-[0.64rem] font-semibold whitespace-nowrap";
const versionTag =
  "rounded bg-card px-1 py-px text-[0.6rem] font-bold text-foreground ring-1 ring-[#d7e2d7]";

const applicants = [
  {
    icon: "flask",
    tone: "bg-accent text-accent-foreground",
    at: "[animation-name:lf-in-36]",
  },
  {
    icon: "video",
    tone: "bg-flare-tint text-flare",
    at: "[animation-name:lf-in-44]",
  },
  {
    icon: "people",
    tone: "bg-muted text-[#395047]",
    at: "[animation-name:lf-in-52]",
  },
] as const;

function Scene({ children }: { children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="h-[6.5rem] w-[9.25rem] shrink-0 overflow-hidden rounded-[13px] border border-[#cfdccf] bg-card shadow-[0_1px_0_rgb(20_32_43/4%),0_10px_22px_-14px_rgb(20_32_43/28%)] md:h-[7.5rem] md:w-full"
    >
      <div className="flex h-5 items-center gap-1 border-b border-[#e3e9e2] px-2.5">
        <span className="size-1.5 rounded-full bg-[#d77a4c]" />
        <span className="size-1.5 rounded-full bg-[#a5c1af]" />
        <span className="size-1.5 rounded-full bg-[#a5c1af]" />
      </div>
      <div className="p-2.5">{children}</div>
    </div>
  );
}

function PublishScene() {
  return (
    <Scene>
      <div className="flex items-center gap-2">
        <AppIcon name="Notebook" seed="notebook" className="size-8 text-[0.7rem]" />
        <div className="grid gap-1.5">
          <span className="h-1.5 w-16 rounded-full bg-[#dfe6df]" />
          <span className="h-1.5 w-10 rounded-full bg-[#e9eee8]" />
        </div>
      </div>
      <div className="relative mt-2.5 h-5 md:mt-4">
        <span
          className={cn(
            chip,
            "bg-muted text-muted-foreground opacity-0",
            part,
            "[animation-name:lf-out-16]",
          )}
        >
          Draft
        </span>
        <span
          className={cn(
            chip,
            "bg-accent text-accent-foreground",
            part,
            "[animation-name:lf-in-16]",
          )}
        >
          <span className="size-1.5 rounded-full bg-primary" />
          Open · 3 slots
        </span>
      </div>
    </Scene>
  );
}

function ApplyScene() {
  return (
    <Scene>
      <div className="flex items-center gap-1.5">
        {applicants.map(({ icon, tone, at }) => (
          <span
            key={icon}
            className="relative size-8 rounded-full border border-dashed border-[#b9c7bb]"
          >
            <span
              className={cn(
                "absolute -inset-px grid place-items-center rounded-full",
                tone,
                part,
                at,
              )}
            >
              <Icon name={icon} size={15} />
            </span>
          </span>
        ))}
      </div>
      <div className="mt-2.5 md:mt-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-[#e3e9e2]">
          <div
            className={cn(
              "h-full origin-left rounded-full bg-primary",
              part,
              "[animation-name:lf-fill]",
            )}
          />
        </div>
        <p className="mt-1 text-[0.62rem] leading-none font-medium text-muted-foreground">
          Slots filled
        </p>
      </div>
    </Scene>
  );
}

function ReviewScene() {
  return (
    <Scene>
      <div className="grid gap-1.5 md:gap-2">
        <div className={versionSlot}>
          <div className={cn(versionRow, part, "[animation-name:lf-in-69]")}>
            <span className={versionTag}>v1</span>
            <span className="text-flare">Changes</span>
          </div>
        </div>
        <div className={versionSlot}>
          <div className={cn(versionRow, part, "[animation-name:lf-in-77]")}>
            <span className={versionTag}>v2</span>
            <span className="text-accent-foreground">Approved</span>
            <span
              className={cn(
                "ml-auto grid size-4 place-items-center rounded-full bg-primary text-primary-foreground",
                part,
                "[animation-name:lf-in-86]",
              )}
            >
              <Check size={11} strokeWidth={3.5} />
            </span>
          </div>
        </div>
      </div>
    </Scene>
  );
}

function Connector({ at }: { at: string }) {
  return (
    <li
      aria-hidden="true"
      className="relative ml-[4.6rem] h-5 w-0 border-l border-dashed border-primary/45 [--lf-tx:0px] [--lf-ty:1.25rem] md:mt-[3.75rem] md:ml-0 md:h-0 md:w-6 md:shrink-0 md:border-t md:border-l-0 md:[--lf-tx:1.5rem] md:[--lf-ty:0px] lg:w-5 lg:[--lf-tx:1.25rem] xl:w-7 xl:[--lf-tx:1.75rem]"
    >
      <span
        className={cn(
          "absolute -top-[3px] -left-[3.5px] size-1.5 rounded-full bg-primary opacity-0 [animation-timing-function:cubic-bezier(0.77,0,0.175,1)]",
          part,
          at,
        )}
      />
    </li>
  );
}

const steps = [
  {
    title: "Publish a campaign",
    copy: "A beta test or a UGC brief, with a deadline and a set number of slots.",
    scene: <PublishScene />,
  },
  {
    title: "Fill the slots",
    copy: "Testers and creators apply. You accept the ones who fit.",
    scene: <ApplyScene />,
  },
  {
    title: "Review to approved",
    copy: "Work comes back in versions until you approve it.",
    scene: <ReviewScene />,
  },
] as const;

const travel = ["[animation-name:lf-dot-a]", "[animation-name:lf-dot-b]"];

/**
 * @returns The three steps of a launch with a small looping demo of each. The demos are decorative; the step text carries the meaning.
 */
export function LaunchFlow() {
  return (
    <section
      aria-labelledby="launch-flow-title"
      className="rounded-panel border border-[#d7e2d7] bg-[#ecf1eb] bg-[radial-gradient(rgb(23_89_74/13%)_1px,transparent_1.5px)] [background-size:19px_19px] p-4 md:p-5"
    >
      <h2
        id="launch-flow-title"
        className="text-[0.72rem] leading-none font-semibold tracking-[0.1em] text-primary uppercase"
      >
        How a launch runs
      </h2>
      <ol className="mt-3.5 flex flex-col md:flex-row md:items-start">
        {steps.flatMap(({ title, copy, scene }, index) => [
          <li
            key={title}
            className="flex items-center gap-3.5 md:min-w-0 md:flex-1 md:flex-col md:items-stretch md:gap-3"
          >
            {scene}
            <div className="min-w-0">
              <p className="text-[0.7rem] leading-none font-bold text-primary tabular-nums">
                0{index + 1}
              </p>
              <h3 className="mt-1.5 text-[0.98rem] leading-[1.25]">{title}</h3>
              <p className="mt-1 text-[0.84rem] leading-[1.4] text-muted-foreground">
                {copy}
              </p>
            </div>
          </li>,
          index < steps.length - 1 && (
            <Connector key={`${title}-next`} at={travel[index]} />
          ),
        ])}
      </ol>
    </section>
  );
}
