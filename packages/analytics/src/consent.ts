import type { AnalyticsConsent } from './AnalyticsConsent.js';
import type { ConsentState } from './ConsentState.js';

const STORAGE_KEY = 'chrisbridewell.analyticsConsent';

function stored(): AnalyticsConsent {
  const value = window.localStorage.getItem(STORAGE_KEY);
  return value === 'granted' || value === 'denied' ? value : 'unset';
}

let state: ConsentState = { consent: stored(), bannerOpen: false };
const listeners = new Set<() => void>();

function publish(next: ConsentState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export function getConsentState(): ConsentState {
  return state;
}

export function getAnalyticsConsent(): AnalyticsConsent {
  return state.consent;
}

export function setAnalyticsConsent(consent: 'granted' | 'denied'): void {
  window.localStorage.setItem(STORAGE_KEY, consent);
  publish({ consent, bannerOpen: false });
}

/** Shows the banner again so the user can change an earlier choice. */
export function reopenConsentBanner(): void {
  publish({ ...state, bannerOpen: true });
}

export function subscribeToConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function onAnalyticsConsentChange(listener: (consent: AnalyticsConsent) => void): () => void {
  let last = state.consent;
  return subscribeToConsent(() => {
    if (state.consent === last) return;
    last = state.consent;
    listener(last);
  });
}

function parentDomains(hostname: string): string[] {
  const labels = hostname.split('.');
  return labels.slice(0, -1).map((_, i) => labels.slice(i).join('.'));
}

/** Google Analytics writes _ga and _ga_<id> on the page's host or its highest parent domain. */
export function clearAnalyticsCookies(): void {
  const names = document.cookie
    .split(';')
    .map((part) => part.split('=')[0]!.trim())
    .filter((name) => name === '_ga' || name.startsWith('_ga_'));
  for (const name of names) {
    document.cookie = `${name}=; Max-Age=0; path=/`;
    for (const domain of parentDomains(window.location.hostname)) {
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`;
    }
  }
}
