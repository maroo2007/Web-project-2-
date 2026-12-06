import type { StorageDriver } from './storage/types';

/** Background job queue used by the API (pg-boss in production, a fake in tests). */
export interface JobQueue {
  enqueueReport(reportId: string): Promise<string | null>;
  isHealthy(): boolean;
  /** Admin page data; null when the queue backend is not available. */
  retry?(jobId: string): Promise<{ id: string; queue: string; state: string } | null>;
}

export interface Deps {
  storage: StorageDriver;
  jobs: JobQueue;
}

let current: Deps | null = null;

export function setDeps(d: Deps) {
  current = d;
}

export function deps(): Deps {
  if (!current) throw new Error('Dependencies are not initialised');
  return current;
}
