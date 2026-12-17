# @chrisbridewell/analytics

The shared Google Analytics setup for every app: an opt-in consent banner, a
Google Analytics loader that waits for that consent, and screen and event
helpers.

Nothing loads and no cookie is set until the user presses **Accept**. Their
choice is kept in `localStorage` (`chrisbridewell.analyticsConsent`), which
is strictly necessary storage and needs no consent. **Decline**, or changing
an earlier Accept to Decline, turns collection off and deletes the `_ga`
cookies. Both buttons look the same so neither is nudged. Ad storage, ad
personalization and Google signals stay off.

## Install

Releases are published as tarballs on this repo's GitHub releases:

```bash
npm install https://github.com/CrispyCabot/chrisbridewell-infrastructure/releases/download/analytics-v0.1.0/chrisbridewell-analytics-0.1.0.tgz
```

A release is cut on every merge to `main` that changes this package and bumps
its version.

## Use

```tsx
import { ConsentBanner, ConsentSettingsButton, startGoogleAnalytics, useScreenViews } from '@chrisbridewell/analytics';
import '@chrisbridewell/analytics/styles.css';

const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID;
if (measurementId) startGoogleAnalytics(measurementId);

// Once, near the root:
{measurementId && <ConsentBanner appName="My app" privacyUrl="https://chrisbridewell.dev/privacy" />}

// Inside the router, with the app's route patterns:
useScreenViews(useLocation().pathname, ['/', '/settings', '/items/:id']);

// On a settings page or footer, so the choice can be changed later:
<ConsentSettingsButton />
```

| Export | Purpose |
| --- | --- |
| `startGoogleAnalytics(id)` | Loads gtag.js for a GA4 measurement ID once the user accepts. Page views are only sent by `useScreenViews` or `logScreen`. |
| `ConsentBanner` | Shown until the user chooses, and again after `reopenConsentBanner()`. `openLink` opens the policy outside an Android WebView. |
| `ConsentSettingsButton` | A link-style button that reopens the banner. |
| `useScreenViews(pathname, routes)` | Logs a `page_view` whose path is the matching route pattern (`/items/:id`), so ids in real URLs never reach Analytics. Unlisted paths are not logged. |
| `logScreen(screen)`, `logEvent(name, params)` | Manual page views and events. Params are a few fixed values, never names, emails, typed text or ids. |
| `useAnalyticsConsent()`, `getAnalyticsConsent()`, `onAnalyticsConsentChange()`, `setAnalyticsConsent()` | For apps that send analytics another way (Firebase): start it only on `granted`, stop it on `denied`. |
| `clearAnalyticsCookies()` | Deletes `_ga` cookies on the host and its parent domains. |

Cookies are host-only (`cookie_domain: 'none'`), so each app's Analytics
cookie stays on its own subdomain and works inside a Capacitor WebView.

The banner reads the same `--cba-*` theme tokens as `@chrisbridewell/auth`
(`--cba-accent`, `--cba-accent-ink`, `--cba-surface`, `--cba-text`,
`--cba-border`, `--cba-radius`, `--cba-font`); without them it uses its own
light and dark colors.

## Google Analytics setup for an app

1. In [Google Analytics](https://analytics.google.com) (the personal Google
   account), **Admin → Create → Property**, named after the app, then add a
   **Web** data stream for the app's URL.
2. In the stream's **Enhanced measurement → Page views → Show advanced
   settings**, turn off **Page changes based on browser history events**; the
   app logs its own screen views.
3. Copy the stream's measurement ID (`G-...`) into the app repo's
   `GA_MEASUREMENT_ID` Actions variable. The next deploy turns analytics on.
