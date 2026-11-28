import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { TrendingDown, Sparkles, BarChart3, Bell } from "lucide-react";
import { HeroAlertSignup } from "@/components/hero-alert-signup";
import { Footer } from "@/components/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Feature } from "@/lib/constants";

const features: Feature[] = [
  {
    icon: TrendingDown,
    title: "Price History",
    description:
      "See how the price of each tracked product has evolved over time before you buy.",
  },
  {
    icon: BarChart3,
    title: "Trend Tracking",
    description:
      "Spot rising and falling prices at a glance with a trend percentage and chart for every product.",
  },
  {
    icon: Bell,
    title: "Smart Alerts",
    description:
      "Set a target price per product, or be alerted whenever a tracked price drops.",
  },
];

export default function Home() {
  return (
    <>
      <Helmet>
        <title>DealPulse | Price Monitoring &amp; Alerts</title>
      </Helmet>
      <header className="relative overflow-hidden border-b border-zinc-200 dark:border-zinc-800">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-zinc-950 dark:via-zinc-900 dark:to-indigo-950" />
        <div className="relative mx-auto max-w-6xl px-6 py-20 sm:py-28 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-medium text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Price Tracking &amp; Alerts
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl dark:text-white">
              Never Overpay Again
            </h1>
            <p className="mt-6 text-lg leading-8 text-zinc-600 dark:text-zinc-400">
              DealPulse records product prices over time and alerts you when they
              drop, so you can choose the right moment to buy.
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
