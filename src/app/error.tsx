"use client";

import { Button } from "@/components/ui/action";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <h1>Unable to load this page</h1>
      <p className="error-copy" role="alert">
        The service may be temporarily unavailable.
      </p>
      <Button onClick={reset}>Try again</Button>
    </>
  );
}
