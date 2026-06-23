import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Home, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Helmet>
        <title>404 - Page Not Found | DealPulse</title>
      </Helmet>
      <div className="flex min-h-full items-center justify-center bg-surface-muted px-6 py-20">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-zinc-100 dark:bg-zinc-800">
          <SearchX className="h-10 w-10 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
        </div>
        <h1 className="text-6xl font-bold tracking-tight text-zinc-900 dark:text-white">
          404
        </h1>
        <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
          This page doesn&rsquo;t exist or has been moved.
        </p>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-500">
          Double-check the URL or head back to the home page.
        </p>
        <Button asChild className="mt-8">
          <Link to="/">
            <Home className="h-4 w-4" />
            Back to Home
          </Link>
        </Button>
      </div>
    </div>
    </>
  );
}
