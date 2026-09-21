// Shared dashboard period definitions. The period selector UI and every
// dashboard API route resolve the same period -> SQL interval mapping, so it
// lives here once to prevent drift between the two routes and the page.

export const PERIODS = ["3d", "7d", "28d", "3m", "6m", "9m", "12m"] as const;
export type Period = (typeof PERIODS)[number];

export const PERIOD_MAP: Record<string, string> = {
  "3d": "3 days",
  "7d": "7 days",
  "28d": "28 days",
  "3m": "3 months",
  "6m": "6 months",
  "9m": "9 months",
  "12m": "12 months",
};

// Resolve a period key to its SQL interval string, or null when unknown.
export function periodToInterval(period: string): string | null {
  return PERIOD_MAP[period] ?? null;
}
