export type OperationalEvent = {
  event: string;
  operationId: string;
  timestamp: string;
  durationMs: number;
  dataMode: 'local' | 'online';
  outcome: 'success' | 'failure';
};

type Sink = (event: OperationalEvent) => void;
let sink: Sink = (event) => {
  // No identifiers, payloads, exception messages, or credentials.
  if (event.outcome === 'failure') console.warn('[CraftFocus operation]', event);
};
let sequence = 0;

export function setOperationalSink(next: Sink): () => void {
  const previous = sink;
  sink = next;
  return () => { sink = previous; };
}

export async function observeOperation<T>(event: string, dataMode: OperationalEvent['dataMode'], action: () => Promise<T>): Promise<T> {
  const started = Date.now();
  const operationId = `${started}-${++sequence}`;
  let outcome: OperationalEvent['outcome'] = 'failure';
  try {
    const result = await action();
    outcome = 'success';
    return result;
  } finally {
    try {
      sink({ event, operationId, dataMode, outcome, timestamp: new Date(started).toISOString(), durationMs: Math.max(0, Date.now() - started) });
    } catch { /* Telemetry must not change business outcomes. */ }
  }
}
