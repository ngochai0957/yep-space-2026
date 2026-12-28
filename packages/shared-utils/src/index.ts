export function nowIso(): string {
  return new Date().toISOString();
}

export function generateId(prefix?: string): string {
  const randomPart =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return prefix ? `${prefix}_${randomPart}` : randomPart;
}

export function generateCommandId(): string {
  return generateId('cmd');
}

export function assertNever(value: never, message = 'Unexpected discriminated union value'): never {
  throw new Error(`${message}: ${String(value)}`);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
