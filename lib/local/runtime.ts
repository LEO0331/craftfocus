// Explicit seams for deterministic tests; production uses platform time and IDs.
export const localRuntime = {
  now: () => Date.now(),
  id: () => crypto.randomUUID(),
};
