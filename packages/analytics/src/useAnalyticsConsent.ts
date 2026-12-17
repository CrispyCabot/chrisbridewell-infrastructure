import { useSyncExternalStore } from 'react';
import type { AnalyticsConsent } from './AnalyticsConsent.js';
import { getConsentState, subscribeToConsent } from './consent.js';

export function useAnalyticsConsent(): AnalyticsConsent {
  return useSyncExternalStore(subscribeToConsent, () => getConsentState().consent);
}
