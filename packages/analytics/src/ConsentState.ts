import type { AnalyticsConsent } from './AnalyticsConsent.js';

export interface ConsentState {
  consent: AnalyticsConsent;
  bannerOpen: boolean;
}
