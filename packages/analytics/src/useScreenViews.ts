import { useEffect } from 'react';
import { useAnalyticsConsent } from './useAnalyticsConsent.js';
import { logScreen } from './googleAnalytics.js';
import { matchScreen } from './matchScreen.js';

/** Logs a page_view for each listed route the user lands on, and once more when they accept. */
export function useScreenViews(pathname: string, routes: readonly string[]): void {
  const consent = useAnalyticsConsent();
  const screen = matchScreen(pathname, routes);
  useEffect(() => {
    if (screen !== undefined && consent === 'granted') logScreen(screen);
  }, [screen, consent]);
}
