import { useSyncExternalStore } from 'react';
import type { ConsentBannerProps } from './ConsentBannerProps.js';
import { getConsentState, setAnalyticsConsent, subscribeToConsent } from './consent.js';

export function ConsentBanner({ appName, privacyUrl, openLink }: ConsentBannerProps) {
  const { consent, bannerOpen } = useSyncExternalStore(subscribeToConsent, getConsentState);
  if (consent !== 'unset' && !bannerOpen) return null;

  return (
    <section className="cbc-banner" role="dialog" aria-live="polite" aria-label="Analytics cookies">
      <p className="cbc-text">
        {appName} would like to use Google Analytics cookies to see which features get used. Nothing is
        collected unless you accept, and you can change this any time.{' '}
        <a
          href={privacyUrl}
          target="_blank"
          rel="noreferrer"
          onClick={
            openLink &&
            ((e) => {
              e.preventDefault();
              openLink(privacyUrl);
            })
          }
        >
          Privacy policy
        </a>
      </p>
      <div className="cbc-actions">
        <button type="button" className="cbc-button" onClick={() => setAnalyticsConsent('denied')}>
          Decline
        </button>
        <button type="button" className="cbc-button" onClick={() => setAnalyticsConsent('granted')}>
          Accept
        </button>
      </div>
    </section>
  );
}
