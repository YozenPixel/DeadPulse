import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { TrendingDown, Sparkles, BarChart3, Bell } from "lucide-react";
import { HeroAlertSignup } from "@/components/hero-alert-signup";
import { Footer } from "@/components/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { heroStats, type Feature } from "@/lib/constants";

const features: Feature[] = [
  {
    icon: TrendingDown,
    title: "Price Drop Predictions",
    description:
      "Our AI analyzes historical trends to forecast when prices will drop, so you can wait for the best deal.",
  },
  {
    icon: BarChart3,
    title: "Market Analytics",
    description:
      "Real-time competitor pricing, promotion detection, and category-wide market intelligence at your fingertips.",
  },
  {
    icon: Bell,
    title: "Smart Alerts",
    description:
      "Get notified the moment a product hits your target price. Set custom thresholds per product.",
  },
];

export default function Home() {
  return (
    <>
      <Helmet>
        <title>DealPulse | Premium AI Price Monitoring &amp; Analytics</title>
      </Helmet>
      <header className="relative overflow-hidden border-b border-zinc-200 dark:border-zinc-800">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-zinc-950 dark:via-zinc-900 dark:to-indigo-950" />
        <div className="relative mx-auto max-w-6xl px-6 py-20 sm:py-28 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-medium text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI-Powered Price Intelligence
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl dark:text-white">
              Never Overpay Again
            </h1>
            <p className="mt-6 text-lg leading-8 text-zinc-600 dark:text-zinc-400">
              DealPulse aggregates prices across millions of products, detects
              promotions, and predicts price drops using AI — so you always buy
              at the right time.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/dashboard">View Dashboard</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#features">Learn More</a>
              </Button>
            </div>

            <HeroAlertSignup />
          </div>

          <div className="mt-16 grid grid-cols-2 gap-6 sm:grid-cols-4">
            {heroStats.map((stat) => (
              <Card
                key={stat.label}
                className="bg-surface-elevated/60 backdrop-blur-sm"
              >
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-zinc-900 dark:text-white">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                    {stat.label}
                  </div>
                  {stat.footnote && (
                    <div className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                      {stat.footnote}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </header>

      <section
        id="features"
        className="scroll-mt-16 border-y border-zinc-200 bg-surface-default py-20 dark:border-zinc-800"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Why DealPulse?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {(features satisfies Feature[]).map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="group transition-all hover:border-blue-200 hover:shadow-md dark:hover:border-blue-800"
                >
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950 dark:text-blue-400 dark:group-hover:bg-blue-600 dark:group-hover:text-white">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
