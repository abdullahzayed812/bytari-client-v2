export const PERIODS = ['today', 'week', 'month', 'year', 'all'] as const;
export type PeriodKey = (typeof PERIODS)[number];

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * The report tabs (`reportsPage`: اليوم / أسبوع / الشهر / السنة / الكل) as
 * inclusive business-date bounds; "أسبوع" = the last 7 days.
 */
export function periodRange(key: PeriodKey, today: string): { from?: string; to?: string } {
  switch (key) {
    case 'today':
      return { from: today, to: today };
    case 'week':
      return { from: addDays(today, -6), to: today };
    case 'month':
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case 'year':
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    default:
      return {};
  }
}
