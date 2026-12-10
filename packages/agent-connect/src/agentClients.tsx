import type { AgentClient } from './AgentClient.js';
import { ExternalLink } from './ExternalLink.js';

export const AGENT_CLIENTS: readonly AgentClient[] = [
  {
    id: 'claude',
    name: 'Claude',
    where: 'Set up on claude.ai, then use it there and in the Claude desktop and mobile apps.',
    requirement: 'On a Team or Enterprise plan, an owner adds it first under Organization settings > Connectors.',
    steps: ({ appName, serverUrl }) => [
      {
        text: (
          <>
            On <ExternalLink href="https://claude.ai">claude.ai</ExternalLink>, open <strong>Customize</strong> &gt;{' '}
            <strong>Connectors</strong> and choose <strong>Add custom connector</strong>.
          </>
        ),
      },
      { text: <>Name it {appName} and paste this server URL:</>, code: serverUrl },
      {
        text: (
          <>
            Choose <strong>Add</strong>, then <strong>Connect</strong>, and sign in with your {appName} account.
          </>
        ),
      },
      {
        text: (
          <>
            In a chat, turn it on from the <strong>+</strong> menu under <strong>Connectors</strong>.
          </>
        ),
      },
    ],
  },
  {
    id: 'claude-duet',
    name: 'Claude Duet',
    where: 'Claude Duet uses the connectors on your Claude account.',
    steps: ({ appName, serverUrl }) => [
      {
        text: (
          <>
            On <ExternalLink href="https://claude.ai">claude.ai</ExternalLink>, open <strong>Customize</strong> &gt;{' '}
            <strong>Connectors</strong>, choose <strong>Add custom connector</strong>, name it {appName} and paste this
            server URL:
          </>
        ),
        code: serverUrl,
      },
      {
        text: (
          <>
            In Claude Duet, open <strong>Settings</strong> &gt; <strong>Plugins</strong> (<strong>Connections</strong> on
            some versions) and find {appName}.
          </>
        ),
      },
      { text: <>Connect it and sign in with your {appName} account.</> },
    ],
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    where: 'Set up on chatgpt.com in a web browser.',
    requirement: 'On a work or school workspace, an admin has to allow custom MCP servers.',
    steps: ({ appName, serverUrl }) => [
      {
        text: (
          <>
            Open <ExternalLink href="https://chatgpt.com/plugins">chatgpt.com/plugins</ExternalLink>, press{' '}
            <strong>+</strong> and choose <strong>Add custom MCP server</strong>.
          </>
        ),
      },
      {
        text: (
          <>
            Name it {appName} and paste this server URL under <strong>Connection</strong>:
          </>
        ),
        code: serverUrl,
      },
      {
        text: (
          <>
            Set <strong>Authentication</strong> to <strong>OAuth</strong>, accept the warning and create it.
          </>
        ),
      },
      { text: <>Install it, then sign in with your {appName} account when ChatGPT asks.</> },
    ],
  },
  {
    id: 'grok',
    name: 'Grok',
    where: 'Set up on grok.com.',
    requirement: 'On Grok Business or Enterprise, a team admin may need to add it first.',
    steps: ({ appName, serverUrl }) => [
      {
        text: (
          <>
            Open <ExternalLink href="https://grok.com/connectors">grok.com/connectors</ExternalLink> and choose{' '}
            <strong>New Connector</strong> &gt; <strong>Custom</strong>.
          </>
        ),
      },
      { text: <>Paste this server URL:</>, code: serverUrl },
      { text: <>Sign in with your {appName} account when Grok asks.</> },
    ],
  },
  {
    id: 'grok-bot',
    name: 'Grok Bot',
    where: 'Works from a chat with your bot on desktop or mobile.',
    requirement: 'If your team limits which servers bots can use, an admin has to allow it.',
    steps: ({ appName, serverName, serverUrl }) => [
      {
        text: <>In a chat with your bot, send:</>,
        code: `Add a custom MCP server called ${serverName} at ${serverUrl}`,
      },
      {
        text: (
          <>
            Check the name and URL it shows, then choose <strong>Add it</strong>.
          </>
        ),
      },
      {
        text: (
          <>
            Choose <strong>Authorize</strong> on the card it posts and sign in with your {appName} account.
          </>
        ),
      },
      {
        text: (
          <>
            You can manage it later under <strong>Settings</strong> &gt; <strong>Plugins</strong> &gt;{' '}
            <strong>Yours</strong>.
          </>
        ),
      },
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    where: 'Set up on gemini.google.com, then use it there and in the Gemini mobile app.',
    requirement: 'Needs a personal Google account, age 18 or older, in the US, with Gemini history on.',
    steps: ({ appName, serverUrl }) => [
      {
        text: (
          <>
            On <ExternalLink href="https://gemini.google.com">gemini.google.com</ExternalLink>, open{' '}
            <strong>Settings</strong> &gt; <strong>Connected Apps</strong> (under <strong>Personal Intelligence</strong>{' '}
            on some accounts).
          </>
        ),
      },
      {
        text: (
          <>
            Under <strong>Custom apps</strong>, choose <strong>Add a custom app</strong> and paste this server URL:
          </>
        ),
        code: serverUrl,
      },
      {
        text: (
          <>
            Choose <strong>Next</strong> and sign in with your {appName} account.
          </>
        ),
      },
    ],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    where: 'Runs in your terminal.',
    steps: ({ appName, serverName, serverUrl }) => [
      { text: <>Run:</>, code: `claude mcp add --transport http ${serverName} ${serverUrl}` },
      {
        text: (
          <>
            Start Claude Code, run <code>/mcp</code>, pick {serverName} and choose to sign in.
          </>
        ),
      },
      { text: <>Sign in with your {appName} account in the browser window that opens.</> },
    ],
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    where: 'Runs in your terminal.',
    steps: ({ appName, serverName, serverUrl }) => [
      { text: <>Run:</>, code: `gemini mcp add --transport http ${serverName} ${serverUrl}` },
      { text: <>Start Gemini CLI and run:</>, code: `/mcp auth ${serverName}` },
      { text: <>Sign in with your {appName} account in the browser window that opens.</> },
    ],
  },
  {
    id: 'grok-build',
    name: 'Grok Build',
    where: 'The desktop coding app, formerly Cursor.',
    steps: ({ appName, serverName, serverUrl }) => [
      {
        text: (
          <>
            Open <code>~/.cursor/mcp.json</code> (every project) or <code>.cursor/mcp.json</code> (one project) and add:
          </>
        ),
        code: JSON.stringify({ mcpServers: { [serverName]: { url: serverUrl } } }, null, 2),
      },
      {
        text: (
          <>
            Open <strong>Customize</strong> in the sidebar and turn {serverName} on.
          </>
        ),
      },
      { text: <>Sign in with your {appName} account when it asks.</> },
    ],
  },
  {
    id: 'vscode',
    name: 'VS Code',
    where: 'Works with Copilot agent mode in VS Code.',
    steps: ({ appName, serverName, serverUrl }) => [
      {
        text: (
          <>
            Open the Command Palette and run <strong>MCP: Add Server</strong>.
          </>
        ),
      },
      {
        text: (
          <>
            Choose <strong>HTTP</strong>, paste this server URL and name it {serverName}:
          </>
        ),
        code: serverUrl,
      },
      { text: <>Start the server when asked and sign in with your {appName} account in the browser.</> },
    ],
  },
];
