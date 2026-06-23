import type { LucideIcon } from 'lucide-react';

export interface Stat {
  label: string;
  value: string;
  footnote?: string;
}

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const heroStats: Stat[] = [
  {
    label: 'Products Tracked',
    value: '10M+',
    footnote: 'Across supported retailers',
  },
  {
    label: 'Price Points/Day',
    value: '50M+',
    footnote: 'Aggregated daily',
  },
  {
    label: 'Avg. Savings',
    value: '23%',
    footnote: 'Reported by active users',
  },
  {
    label: 'Prediction Accuracy',
    value: '94%',
    footnote: 'Category-dependent; Q1 2026 avg.',
  },
];
