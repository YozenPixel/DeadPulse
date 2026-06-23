import { Helmet } from "react-helmet-async";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { ProductDashboard } from "@/components/dashboard/product-dashboard";
import { ErrorBoundary } from "@/components/error-boundary";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  return (
    <>
      <Helmet>
        <title>Dashboard | DealPulse</title>
      </Helmet>
      <div className="min-h-full bg-surface-muted">
      <div className="mx-auto max-w-6xl px-6 py-8 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Live Market Watchlist
            </h1>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">
              Track prices, trends, and predictions for your favorite products in real-time.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>
        <ErrorBoundary>
          <ProductDashboard showTitle />
        </ErrorBoundary>
      </div>
    </div>
    </>
  );
}
