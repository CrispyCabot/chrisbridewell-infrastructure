# @chrisbridewell/agent-connect

The shared "connect your AI assistant" panel for every app that has an MCP
server, and the OAuth helpers that let those assistants sign in.

The panel shows the app's MCP server URL with a copy button and a row of
assistants to pick from. Picking one shows its setup steps. The choice is kept
in `localStorage`, so the user sees the same assistant next time.

Assistants covered: Claude, Claude Duet, ChatGPT, Grok, Grok Bot, Gemini,
Claude Code, Gemini CLI, Grok Build (formerly Cursor) and VS Code. Each one can
add a remote MCP server that signs in with OAuth. Steps follow each product's
own documentation as of December 2026; Claude Duet's steps assume connectors
added on claude.ai show up in Duet's Settings.

## Install

Releases are published as tarballs on this repo's GitHub releases:

```bash
npm install https://github.com/CrispyCabot/chrisbridewell-infrastructure/releases/download/agent-connect-v0.1.0/chrisbridewell-agent-connect-0.1.0.tgz
```

A release is cut on every merge to `main` that changes this package and bumps
its version.

## Panel

```tsx
import { AgentConnectPanel } from '@chrisbridewell/agent-connect';
import '@chrisbridewell/agent-connect/styles.css';

<AgentConnectPanel appName="My app" serverUrl={`${config.apiUrl}/mcp`} openLink={openExternalPage} />;
```

| Prop | Purpose |
| --- | --- |
| `appName` | Shown in the heading and steps. |
| `serverUrl` | The app's MCP endpoint. |
| `serverName` | Name used in CLI commands and config files. Defaults to `appName` as a slug. |
| `clients` | Which assistants to show, in order. Defaults to all of them. |
| `initialClient` | Assistant shown first when the user has no saved choice. |
| `heading`, `intro`, `footer` | Replace the default heading and intro, or add a footer. |
| `openLink` | Opens external links. Pass the app's in-app browser opener on Android so links leave the WebView. |

The panel reads the same `--cba-*` theme tokens as `@chrisbridewell/auth`
(`--cba-accent`, `--cba-accent-ink`, `--cba-surface`, `--cba-field`,
`--cba-text`, `--cba-muted`, `--cba-border`, `--cba-radius`, `--cba-font`).
Set them on `.agc-root` or any ancestor; without them it uses its own light and
dark colors.

## OAuth helpers

MCP clients register their own redirect URIs, but the shared Cognito pool only
lets each app client redirect to URLs listed in its CDK stack. So the app's API
owns one callback, `<api origin>/oauth/callback`, and forwards the sign-in
result to the assistant:

1. `/oauth/authorize` checks the assistant's `redirect_uri` with
   `isAllowedAgentRedirect`, packs it and the assistant's `state` into
   Cognito's `state` with `packAgentState`, and sends Cognito the API callback
   as `redirect_uri`.
2. `/oauth/callback` reads Cognito's `state` with `unpackAgentState` and
   redirects to `agentCallbackUrl(agent, query, issuer)`, which carries over
   `code` or `error`, restores the assistant's `state`, and adds `iss`.
3. `/oauth/token` swaps the assistant's `redirect_uri` for the API callback
   before calling Cognito. PKCE still ties the code to the assistant that
   started the sign-in.
4. `/oauth/register` keeps only redirect URIs that pass
   `allowedAgentRedirects`, and fails only when none do.

```ts
import {
  agentCallbackUrl,
  allowedAgentRedirects,
  isAllowedAgentRedirect,
  packAgentState,
  unpackAgentState,
} from '@chrisbridewell/agent-connect/server';
```

The `./server` entry has no React dependency.

The allow-list in `src/agentRedirects.ts` holds each assistant's published
redirect URIs, plus `http` loopback addresses on any port for desktop and CLI
clients. A new assistant goes there and in `src/agentClients.tsx`.
