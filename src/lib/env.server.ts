// SERVER ONLY. Reads server secrets from the environment by NAME. Values never live in the repo.
const env = () => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

/** Value of a server env var, or undefined when missing/empty. */
export function readEnv(name: string): string | undefined {
  const v = env()[name];
  return v && v.trim() ? v.trim() : undefined;
}

/** Value of a required server env var; throws a clear error when missing (fail closed). */
export function requireEnv(name: string): string {
  const v = readEnv(name);
  if (!v) throw new Error(`Server misconfigured: ${name} is not set. See docs/LAUNCH_SETUP.md.`);
  return v;
}
