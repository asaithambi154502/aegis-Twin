export const LIVE_VITALS_ROUTE = "/vitals" as const;

export function getPostApplyRoute(applied: boolean): typeof LIVE_VITALS_ROUTE | null {
  return applied ? LIVE_VITALS_ROUTE : null;
}
