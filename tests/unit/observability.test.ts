import { expect, it, vi } from 'vitest';
import { observeOperation, setOperationalSink } from '@/lib/observability';

it('records outcomes without payloads and preserves original errors', async () => {
  const sink = vi.fn();
  const restore = setOperationalSink(sink);
  try {
    await expect(observeOperation('focus.started', 'local', async () => 42)).resolves.toBe(42);
    const error = new Error('private details');
    await expect(observeOperation('focus.finalized', 'online', async () => { throw error; })).rejects.toBe(error);
    expect(sink.mock.calls[0][0]).toMatchObject({ event: 'focus.started', outcome: 'success', dataMode: 'local' });
    expect(sink.mock.calls[1][0]).toMatchObject({ event: 'focus.finalized', outcome: 'failure' });
    expect(JSON.stringify(sink.mock.calls)).not.toContain('private details');
  } finally { restore(); }
});

it('does not fail an operation if telemetry fails', async () => {
  const restore = setOperationalSink(() => { throw new Error('sink unavailable'); });
  try {
    await expect(observeOperation('focus.started', 'local', async () => 1)).resolves.toBe(1);
  } finally { restore(); }
});
