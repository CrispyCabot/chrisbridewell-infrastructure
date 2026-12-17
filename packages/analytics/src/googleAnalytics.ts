import type { AnalyticsConsent } from './AnalyticsConsent.js';
import { clearAnalyticsCookies, getAnalyticsConsent, onAnalyticsConsentChange } from './consent.js';

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
    [disableFlag: `ga-disable-${string}`]: boolean;
  }
}

let measurementId: string | null = null;
let loaded = false;

function load(id: string): void {
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag() {
    // gtag.js reads the arguments object itself, not an array.
    window.dataLayer.push(arguments);
  };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  window.gtag('js', new Date());
  window.gtag('config', id, {
    send_page_view: false,
    cookie_domain: 'none',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  loaded = true;
}

function apply(id: string, consent: AnalyticsConsent): void {
  window[`ga-disable-${id}`] = consent !== 'granted';
  if (consent === 'granted') {
    if (loaded) window.gtag('consent', 'update', { analytics_storage: 'granted' });
    else load(id);
    return;
  }
  if (loaded) window.gtag('consent', 'update', { analytics_storage: 'denied' });
  clearAnalyticsCookies();
}

/** Loads Google Analytics only once the user has accepted, and stops it when they decline. */
export function startGoogleAnalytics(id: string): void {
  measurementId = id;
  if (getAnalyticsConsent() === 'granted') apply(id, 'granted');
  onAnalyticsConsentChange((consent) => apply(id, consent));
}

function collecting(): boolean {
  return measurementId !== null && loaded && getAnalyticsConsent() === 'granted';
}

/** A page_view whose path is the screen's route pattern, so ids in real URLs never reach Analytics. */
export function logScreen(screen: string): void {
  if (!collecting()) return;
  window.gtag('event', 'page_view', {
    page_title: screen,
    page_location: `${window.location.origin}${screen}`,
  });
}

/** Params must be a few fixed values, never names, emails, typed text or ids. */
export function logEvent(name: string, params: Record<string, string | number> = {}): void {
  if (!collecting()) return;
  window.gtag('event', name, params);
}
