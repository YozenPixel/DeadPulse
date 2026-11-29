import type { PricePoint } from '@dealpulse/contracts';
import { formatTrend, trendLabel } from '@/lib/format';

interface SparklineChartProps {
  data: PricePoint[];
  trend: number;
  productName: string;
}

export function SparklineChart({ data, trend, productName }: SparklineChartProps) {
  if (data.length === 0) {
    return (
      <div className="mt-4 flex h-[200px] w-full items-center justify-center text-sm text-zinc-400">
        No price data available
      </div>
    );
  }

  const prices = data.map((point) => point.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const width = 280;
  const height = 120;
  const padding = 8;

  const points = data
    .map((point, index) => {
      const x =
        padding +
        (index / Math.max(data.length - 1, 1)) * (width - padding * 2);
      const y =
        height - padding - ((point.price - min) / range) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const strokeColor = trend < 0 ? '#16a34a' : '#dc2626';
  const summary = `${productName} price trend: ${formatTrend(trend)} ${trendLabel(trend)} over ${data.length} data points.`;

  return (
    <div className="mt-4 h-[200px] w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-full w-full"
        role="img"
        aria-label={summary}
        preserveAspectRatio="none"
      >
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={points}
        />
      </svg>
      <table className="sr-only">
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point, index) => (
            <tr key={`${index}-${point.date}`}>
              <td>{point.date}</td>
              <td>{point.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
