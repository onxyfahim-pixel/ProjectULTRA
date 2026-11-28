import { AsyncLocalStorage } from 'node:async_hooks';

// Ensure AsyncLocalStorage is registered on globalThis before Next.js server modules evaluate.
const g = globalThis as Record<string, unknown>;
if (typeof g.AsyncLocalStorage !== 'function') {
  g.AsyncLocalStorage = AsyncLocalStorage;
}
