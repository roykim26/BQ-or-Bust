import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDirectory = dirname(fileURLToPath(import.meta.url));

/**
 * Analytics data lives beside the game database under `data/`, independent of
 * the current working directory so the server, Docker image, and report script
 * all agree on the same file.
 */
export function resolveAnalyticsPath(): string {
  const configured = process.env.ANALYTICS_DB_PATH?.trim();
  return configured || resolve(moduleDirectory, '../../data', 'analytics.db');
}
