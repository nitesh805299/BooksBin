"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/States";

export default function StoreError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="px-5 py-20">
      <ErrorNote
        title="This page could not load."
        action={
          <div className="flex justify-center gap-3">
            <Button onClick={reset}>Try again</Button>
            <ButtonLink href="/" variant="secondary">
              Home
            </ButtonLink>
          </div>
        }
      >
        The shop may be restarting. Wait a moment and try again.
      </ErrorNote>
    </div>
  );
}
