"use client";

import { CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <>
      <h1>Unable to load this page</h1>
      <Alert variant="destructive" className="mt-3 mb-5 max-w-xl">
        <CircleAlert aria-hidden="true" />
        <AlertDescription>
          The service may be temporarily unavailable.
        </AlertDescription>
      </Alert>
      <Button onClick={() => retry()}>Try again</Button>
    </>
  );
}
