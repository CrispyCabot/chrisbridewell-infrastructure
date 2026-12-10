import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { AgentClient } from './AgentClient.js';
import type { AgentClientId } from './AgentClientId.js';
import type { AgentConnectPanelProps } from './AgentConnectPanelProps.js';
import { AGENT_CLIENTS } from './agentClients.js';
import { CodeLine } from './CodeLine.js';
import { LinkOpenerContext } from './linkOpener.js';
import { serverNameFor } from './serverNameFor.js';

const STORAGE_KEY = 'agent-connect:client';

function storedClient(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeClient(id: AgentClientId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    return;
  }
}

export function AgentConnectPanel({
  appName,
  serverUrl,
  serverName = serverNameFor(appName),
  clients,
  initialClient,
  heading,
  intro,
  footer,
  openLink,
}: AgentConnectPanelProps) {
  const shown = useMemo<AgentClient[]>(
    () =>
      clients === undefined
        ? [...AGENT_CLIENTS]
        : clients.flatMap((id) => AGENT_CLIENTS.filter((c) => c.id === id)),
    [clients],
  );
  const [selected, setSelected] = useState<AgentClientId | undefined>(() => {
    const saved = storedClient();
    return shown.find((c) => c.id === saved)?.id ?? initialClient ?? shown[0]?.id;
  });
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();

  const active = shown.find((c) => c.id === selected) ?? shown[0];
  if (active === undefined) return null;

  function choose(id: AgentClientId) {
    setSelected(id);
    storeClient(id);
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = shown.length - 1;
    const next =
      e.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null;
    const target = next === null ? undefined : shown[next];
    if (next === null || target === undefined) return;
    e.preventDefault();
    choose(target.id);
    tabs.current[next]?.focus();
  }

  const steps = active.steps({ appName, serverUrl, serverName });

  return (
    <LinkOpenerContext.Provider value={openLink}>
      <section className="agc-root" aria-labelledby={`${baseId}-heading`}>
        <h2 className="agc-heading" id={`${baseId}-heading`}>
          {heading ?? `Use ${appName} from your AI assistant`}
        </h2>
        <p className="agc-intro">
          {intro ??
            `${appName} has an MCP server, so AI assistants can work with your ${appName} data after you sign in. Pick yours to see how to connect it.`}
        </p>

        <div className="agc-url">
          <span className="agc-url__label">Server URL</span>
          <CodeLine code={serverUrl} />
        </div>

        <div className="agc-tabs" role="tablist" aria-label="AI assistant">
          {shown.map((client, index) => (
            <button
              key={client.id}
              ref={(el) => {
                tabs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${client.id}`}
              aria-selected={client.id === active.id}
              aria-controls={`${baseId}-panel`}
              tabIndex={client.id === active.id ? 0 : -1}
              className={client.id === active.id ? 'agc-tab agc-tab--active' : 'agc-tab'}
              onClick={() => choose(client.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
            >
              {client.name}
            </button>
          ))}
        </div>

        <div className="agc-panel" role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${active.id}`}>
          <p className="agc-where">{active.where}</p>
          <ol className="agc-steps">
            {steps.map((step, i) => (
              <li key={i} className="agc-step">
                <div className="agc-step__text">{step.text}</div>
                {step.code !== undefined && <CodeLine code={step.code} />}
              </li>
            ))}
          </ol>
          {active.requirement !== undefined && <p className="agc-note">{active.requirement}</p>}
        </div>

        {footer !== undefined && <div className="agc-footer">{footer}</div>}
      </section>
    </LinkOpenerContext.Provider>
  );
}
