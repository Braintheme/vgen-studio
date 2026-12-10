import type { RenderJobDto } from '@vgen/shared';

type TimedRender = Pick<RenderJobDto, 'status' | 'startedAt' | 'finishedAt'>;

/**
 * Seconds a finished render took, from its start in the worker to the saved file.
 * The wait in the queue is not included; null for anything but a finished render.
 */
export const renderSeconds = ({ status, startedAt, finishedAt }: TimedRender): number | null => {
  if (status !== 'done' || !startedAt || !finishedAt) return null;
  return Math.max(0, (Date.parse(finishedAt) - Date.parse(startedAt)) / 1000);
};

/** "48 s", "1 min 6 s", "1 h 2 min": whole seconds, none once it takes an hour. */
export const formatElapsed = (seconds: number): string => {
  const total = Math.round(seconds);
  if (total < 60) return `${String(total)} s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${String(minutes)} min ${String(total % 60)} s`;
  return `${String(Math.floor(minutes / 60))} h ${String(minutes % 60)} min`;
};
