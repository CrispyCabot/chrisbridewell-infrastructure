# @chrisbridewell/auth

The shared sign-in screen for every app on the shared Cognito user pool. It
replaces the Cognito hosted UI with a React screen that talks to Cognito
directly (SRP through `aws-amplify/auth`), so sign-in stays inside the app,
including inside a Capacitor WebView.

It covers sign in, sign up, email confirmation, forgot and reset password, and
a forced new password. Sessions refresh on their own, and a session left by the
old hosted-UI login (oidc-client-ts in `localStorage`) is adopted on first load,
so existing users stay signed in.

## Install

Releases are published as tarballs on this repo's GitHub releases:

```bash
npm install https://github.com/CrispyCabot/chrisbridewell-infrastructure/releases/download/auth-v0.2.0/chrisbridewell-auth-0.2.0.tgz
```

The app client must allow `ALLOW_USER_SRP_AUTH` and `ALLOW_REFRESH_TOKEN_AUTH`.

## Use

```tsx
import { CognitoAuthProvider, SignInScreen, useCognitoAuth } from '@chrisbridewell/auth';
import '@chrisbridewell/auth/styles.css';

<CognitoAuthProvider config={{ userPoolId, userPoolClientId }}>
  <App />
</CognitoAuthProvider>;

const { status, session, signOut } = useCognitoAuth();
if (status === 'signed-out') return <SignInScreen appName="My app" />;
```

`session` holds `idToken`, `accessToken`, `sub`, `email` and `expiresAt`.
`SignInScreen` also takes `logo`, `initialStep` (`'signIn'` or `'signUp'`),
`passwordHint`, `footer`, `fullScreen`, `subtitle` (replaces the sign-in
step's subtitle), `allowSignUp` (default `true`) and `onSignedIn`.

## Account deletion

Every app on the shared pool offers account deletion in two places: inside the
app (web and Android), and on a public web page that Google Play links to.

```tsx
import { DeleteAccountPage, DeleteAccountPanel } from '@chrisbridewell/auth';

// Inside the signed-in app, for example on a settings page
<DeleteAccountPanel appName="My app" onDelete={deleteMyAccount} appDataSummary={<p>...</p>} />

// Public route such as /delete-account, outside the app's sign-in gate
<DeleteAccountPage appName="My app" onDelete={deleteMyAccount} appDataSummary={<p>...</p>} />
```

`onDelete(session)` calls the app's own API (`DELETE /v1/account` by
convention) and throws an `Error` whose message is shown to the user if it
fails. The user confirms by typing their email. On success the panel signs
out, and the next `SignInScreen` shows that the account was deleted.
`DeleteAccountPage` signs the user in first (sign-up hidden) and ends on an
"Account deleted" card.

The shared pool means one account signs in to every app, so the copy says that
deleting it removes the sign-in and data in all of them. The server side lives
in this repo's `account-deletion` Lambda; see the infrastructure README.

## Theming

Set these on `.cba-root` from the app's own tokens. Anything left unset falls
back to a neutral light or dark default.

| Variable | Used for |
|---|---|
| `--cba-accent`, `--cba-accent-ink` | primary button and its text |
| `--cba-bg`, `--cba-surface`, `--cba-field` | page, card and input backgrounds |
| `--cba-text`, `--cba-muted`, `--cba-border` | text, secondary text and lines |
| `--cba-danger` | error banner |
| `--cba-radius`, `--cba-font` | corner radius and font |

## Releasing

Bump `version` in `package.json` and merge to `main`. The `Release auth`
workflow packs the package and publishes it as the `auth-v<version>` release.
Apps then point their dependency at the new tarball URL.

```bash
npm run build --workspace @chrisbridewell/auth
npm run typecheck --workspace @chrisbridewell/auth
```
