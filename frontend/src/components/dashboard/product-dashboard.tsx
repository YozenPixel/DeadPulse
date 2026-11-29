import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { Button } from '@/components/ui/button';
import { fetchProducts } from '@/services/product-service';
import { formatPrice, formatTrend, trendLabel } from '@/lib/format';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { FeedbackPanel } from '@/components/ui/feedback-panel';
import { SparklineChart } from '@/components/dashboard/sparkline-chart';
import { PriceAlertButton } from '@/components/price-alert-button';
import { API_BASE_URL } from '@/lib/api-config';

function SkeletonCard() {
  return (
    <Card className="animate-pulse">
      <CardContent className="p-4">
        <div className="h-5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className="mt-3 h-7 w-1/3 rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className="mt-2 h-4 w-1/4 rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className="mt-4 h-[200px] w-full rounded bg-zinc-100 dark:bg-zinc-800" />
      </CardContent>
    </Card>
  );
}

const gridClassName = 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3';
/** Fills rows of one, two and three cards. */
const PAGE_SIZE = 12;

export function ProductDashboard() {
  const [searchQuery, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  // One request once typing pauses, not one per key
  const search = useDebouncedValue(searchQuery.trim(), 300);

  const setSearchQuery = (value: string) => {
    setSearchValue(value);
    setPage(1);
  };

  const {
    data,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey: ['products', search, page],
    queryFn: () => fetchProducts({ search, page, limit: PAGE_SIZE }),
    // The current cards stay on screen while the next ones load
    placeholderData: keepPreviousData,
  });

  const products = data?.products;
  const totalPages = data?.pagination?.totalPages ?? 1;
  const usingMockData = data?.source === 'mock';

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="mb-6 h-8 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className={gridClassName}>
          {[1, 2, 3].map((item) => (
            <SkeletonCard key={item} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
          Market Watchlist
        </h2>
        <div className="relative w-full sm:w-72">
          <label htmlFor="product-search" className="sr-only">
            Search products by name or category
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <Input
            id="product-search"
            type="search"
            maxLength={100}
            placeholder="Search by name or category..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="pl-9 pr-11"
            aria-label="Search products by name or category"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:hover:text-zinc-300"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {usingMockData && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300" role="status">
          Showing demo data. Start the API at{' '}
          <code className="rounded bg-white/70 px-1 py-0.5 dark:bg-black/30">{API_BASE_URL}</code>{' '}
          and run{' '}
          <code className="rounded bg-white/70 px-1 py-0.5 dark:bg-black/30">npm run db:seed</code>{' '}
          in <code className="rounded bg-white/70 px-1 py-0.5 dark:bg-black/30">backend/</code> for live products.
        </p>
      )}

      {isError ? (
        // The search field stays usable: another query may succeed
        <FeedbackPanel
          variant="error"
          title="Failed to load products"
          description="There was an error fetching the product data. Please try again."
          actionLabel="Retry"
          onAction={() => refetch()}
        />
      ) : products && products.length === 0 ? (
        <FeedbackPanel
          variant="empty"
          title={search ? 'No products found' : 'No products to display yet'}
          description={
            search
              ? 'Try a different search term or clear the filter.'
              : undefined
          }
          icon={Search}
        >
          {search && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 text-sm font-medium text-blue-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:text-blue-400"
            >
              Clear the filter
            </button>
          )}
        </FeedbackPanel>
      ) : (
        <div
          className={`${gridClassName} ${isPlaceholderData ? 'opacity-60' : ''}`}
          aria-busy={isPlaceholderData}
        >
          {products?.map((product) => (
            <Card
              key={product.id}
              className="group transition-all hover:border-blue-200 hover:shadow-md dark:hover:border-blue-800"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-zinc-900 dark:text-white">{product.name}</h3>
                  <Badge variant="secondary" className="shrink-0">
                    {product.category}
                  </Badge>
                </div>
                <p className="mt-2 text-xl font-medium text-zinc-900 dark:text-white">
                  {formatPrice(product.price)}
                </p>
                <Badge
                  variant={product.trend < 0 ? 'success' : 'warning'}
                  className="mt-2"
                >
                  {formatTrend(product.trend)} {trendLabel(product.trend)}
                </Badge>
                <SparklineChart
                  data={product.priceHistory}
                  trend={product.trend}
                  productName={product.name}
                />
                <PriceAlertButton
                  product={{
                    id: product.id,
                    name: product.name,
                    price: product.price,
                  }}
                  className="mt-4 w-full"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Product pages"
          className="mt-8 flex items-center justify-center gap-4"
        >
          <Button
            variant="outline"
            className="min-h-11"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <p
            className="text-sm text-zinc-600 dark:text-zinc-400"
            aria-live="polite"
          >
            Page {page} of {totalPages}
          </p>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={page >= totalPages || isPlaceholderData}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
