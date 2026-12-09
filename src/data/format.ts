import type { ChangeKind, SessionExercise } from './types';

export function prescription(x: Pick<SessionExercise, 'sets' | 'reps' | 'time' | 'weight' | 'distance' | 'pace'>) {
  const amount = x.distance ?? (x.reps ? (/^\d+$/.test(x.reps) ? `${x.reps} reps` : x.reps) : x.time ?? '');
  const extra = x.pace ? ` · ${paceLabel(x.pace)}` : x.weight ? ` · ${x.weight}` : '';
  return `${x.sets} ${x.sets === 1 ? 'set' : 'sets'} of ${amount}${extra}`;
}

// "4:30" -> "4:30 per km"; anything already worded is left alone.
export const paceLabel = (p: string) => (/^\d+:\d{2}$/.test(p.trim()) ? `${p.trim()} per km` : p);

// Timed exercises (isometric holds, intervals) store their time as "30 sec".
// Returns the seconds when it's a plain number of seconds, otherwise undefined.
export function holdSeconds(x: Pick<SessionExercise, 'time'>): number | undefined {
  const m = x.time?.match(/^(\d+)\s*(s|sec|secs|seconds?)\b/i);
  if (m) return Number(m[1]);
  const mins = x.time?.match(/^(\d+)\s*(min|mins|minutes?)\b/i);
  return mins ? Number(mins[1]) * 60 : undefined;
}

export function agoLabel(minutes: number) {
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} hr ago`;
  const d = Math.round(minutes / 1440);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
}

export const CHANGE_LABELS: Record<ChangeKind, string> = {
  'lowered-weight': 'Lowered the weight',
  'raised-weight': 'Went heavier',
  'changed-variation': 'Changed the variation',
  'fewer-reps': 'Did fewer reps',
  issue: "Something didn't feel right",
};
