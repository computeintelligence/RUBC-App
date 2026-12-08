import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function DefaultCatchBoundary({ error }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 py-24">
      <h1 className="text-xl font-semibold">This page could not be loaded.</h1>
      {error?.message ? <p className="text-muted-foreground">{error.message}</p> : null}
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => window.location.reload()}>
          Try again
        </Button>
        <Button asChild>
          <Link to="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}
