// Records follow the data model in the spec. Every record belongs to a trainer
// business so more PTs can be added later without a rebuild.

export type ID = string;

export type Business = {
  id: ID;
  name: string;
  trainerName: string;
  town: string;
  brandColor: string;
  // The business's own look inside the app. Empty means TrainHog's default.
  theme?: { brand?: string; ink?: string };
  logo?: string; // a built-in logo key ('jmh') or an image link
};

export type Category =
  | 'Strength'
  | 'Mobility'
  | 'Cardio'
  | 'Rehab'
  | 'Warm-ups'
  | 'Home workouts'
  | 'Balance';

export type Client = {
  id: ID;
  businessId: ID;
  firstName: string;
  lastName: string;
  initials: string;
  contact: string;
  ageGroup: 'under-18' | 'adult' | 'senior';
  goals: string;
  conditions: string;
  trainerNotes: string;
  programme: string;
  easyView: boolean;
  invite: 'joined' | 'sent' | 'guardian-sent' | 'paused';
  lastActive: string; // human readable for the demo
  daysSinceActive: number;
  goalType?: 'lose' | 'gain' | 'maintain'; // which way bodyweight should go
  planWeeks?: number; // length of the current plan, e.g. 8
  planStart?: string; // ISO date the plan started
  community?: boolean; // opted in to the community feed
  dailyGoals?: DailyGoal[]; // set by the trainer, ticked by the client each day
  deloadWeeks?: DeloadWeek[]; // weeks the trainer marked as deload, and what changes in each
  calendarNotes?: CalendarNote[]; // the trainer's notes on dates: race day, away, extra work
};

// A note the trainer pins to a date on one client's calendar.
export type CalendarNote = { id: ID; date: string; text: string };

// A deload week for one client. What changes differs from person to person
// (Hogan, 2026-11-25): fewer sessions, fewer sets, or lighter weights, or a mix.
export type DeloadChange = 'sessions' | 'sets' | 'weight';
export type DeloadWeek = {
  week: string; // Monday of the week (ISO date)
  changes: DeloadChange[];
  sessions?: number; // with 'sessions': how many sessions that week
  note?: string; // shown to the client, e.g. "Keep it at RPE 6"
};

// A daily goal the trainer sets for one client. Clients just tick Hit or not.
export type DailyGoalKind = 'steps' | 'water' | 'meals' | 'protein' | 'sleep' | 'custom';
export type DailyGoal = {
  id: ID;
  kind: DailyGoalKind;
  target?: number; // 8000 steps, 2 litres, 3 meals, 120 g, 8 hours
  label?: string; // for custom goals, e.g. "10 minutes of stretching"
};

// One client's ticks for one day: goal id -> hit (meals: one tick per meal).
export type GoalDay = { clientId: ID; date: string; hits: Record<ID, boolean | boolean[]> };

// Hogan's library categories: stretches, drills, cardio and each muscle group.
export type ExerciseCategory =
  | 'Dynamic stretches'
  | 'Static stretches'
  | 'Drills'
  | 'Cardiovascular'
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Core'
  | 'Glutes'
  | 'Quads'
  | 'Hamstrings'
  | 'Calves'
  | 'Full body';

export type Exercise = {
  id: ID;
  businessId: ID;
  name: string;
  category?: ExerciseCategory;
  videoUrl?: string; // e.g. an unlisted YouTube or Vimeo link
  videoCredit?: string; // who filmed it, shown on the video, e.g. "JMH Fitness"
  videoLength: string; // e.g. "0:18"
  coachingNotes: string;
  steps: string[];
  easier?: string;
  harder?: string;
  tags: string[];
};

// The parts of a session, in the order they happen.
export type SectionId = 'cv-warmup' | 'mobility' | 'specific-mobility' | 'drills' | 'main' | 'cv-finisher' | 'cooldown';

// Weights session or CV session: decides which parts are offered.
export type SessionKind = 'weights' | 'cv';

export type SessionExercise = {
  exerciseId: ID;
  section?: SectionId; // missing means the main part
  sets: number;
  reps?: string; // "10" or "8 each side"
  time?: string; // "30 sec"
  distance?: string; // CV sessions: per set, e.g. "400 m" or "1.5 km"
  weight?: string;
  pace?: string; // CV sessions: target pace per km instead of a weight, e.g. '4:30'
  tempo?: string; // e.g. "3-1-1-0" (3 seconds down)
  effort?: number; // 1 to 10
  effortScale?: 'RPE' | 'RIR';
  // Joined to the next exercise: a superset (no rest between) or a circuit
  // (no rest between, rest after the round).
  join?: 'superset' | 'circuit';
  dropSet?: boolean;
  restSec: number;
  note?: string;
  ifStruggling?: string; // Hogan's tip if the client can't manage it
};

export type Session = {
  id: ID;
  businessId: ID;
  name: string;
  category: Category;
  kind?: SessionKind;
  programme?: string; // a phased template, e.g. "Shoulder mobility"
  phase?: number; // 1, 2, 3 ...
  minutes: number;
  equipment: string;
  level: 1 | 2 | 3;
  purpose: string;
  safetyNote?: string;
  exercises: SessionExercise[];
  updated: string;
  archived?: boolean; // deleted, but kept so finished sessions in clients' history still show
};

export type Assignment = {
  id: ID;
  clientId: ID;
  sessionId: ID;
  days: string[]; // e.g. ["Thu", "Sat"]
  favourite?: boolean;
  isNew?: boolean;
  plan?: SessionExercise[]; // this client's own sets, reps, weight and rest
  createdOn?: string; // ISO date, so a weekly session only counts as missed after it was set
};

// A session on a specific date in a client's calendar (Hogan taps a day to add one).
export type PlannedSession = {
  id: ID;
  clientId: ID;
  sessionId: ID;
  date: string; // ISO date
  position: number; // order within the day
  plan?: SessionExercise[]; // the trainer's changes for this client on this day only
};

export type Feel = 1 | 2 | 3 | 4 | 5; // Really hard ... Really easy

export type PainReport = {
  id: ID;
  clientId: ID;
  sessionLogId?: ID;
  area: string;
  side: 'Left' | 'Right' | 'Both' | 'Middle';
  view: 'front' | 'back';
  severity: number; // 0 to 10
  type: 'Sharp' | 'Dull ache' | 'Pulling' | 'Swelling' | 'Not sure';
  when: string;
  status: 'new' | 'seen' | 'resolved';
  at: string;
  minutesAgo: number;
  redFlag?: boolean;
};

export type CheckIn = {
  feel: Feel;
  effort: number; // 1 to 10 (RPE)
  enjoyed?: string;
  hardExerciseIds: ID[];
  hardNote?: string;
  pain: boolean;
  forTrainer?: string;
  voiceNote?: { length: string; transcript: string };
};

export type SessionLog = {
  id: ID;
  clientId: ID;
  sessionId: ID;
  date: string; // ISO date
  dateLabel: string;
  completedExerciseIds: ID[];
  changes?: ExerciseChange[];
  checkIn?: CheckIn;
  seenByTrainer: boolean;
  minutesAgo: number;
};

export type DiaryEntry = {
  id: ID;
  clientId: ID;
  date: string;
  dateLabel: string;
  text: string;
};

export type Reply = {
  id: ID;
  targetId: ID; // a session log, pain report or diary entry
  text: string;
  at: string;
};

export type Message = {
  id: ID;
  clientId: ID;
  text: string;
  at: string;
};

// What a client noted on an exercise during a session.
export type ChangeKind = 'lowered-weight' | 'raised-weight' | 'changed-variation' | 'fewer-reps' | 'issue';

export type ExerciseChange = {
  exerciseId: ID;
  kinds: ChangeKind[];
  weightUsed?: string;
  repsDone?: string;
  note?: string;
};

// Progress over the plan: bodyweight and the top weight on key lifts.
export type BodyweightEntry = { clientId: ID; date: string; kg: number };
export type LiftEntry = { clientId: ID; exerciseId: ID; date: string; kg: number };

export type WeeklyAnswer = { questionId: string; value: string | number };

export type WeeklyCheckIn = {
  id: ID;
  clientId: ID;
  date: string;
  dateLabel: string;
  answers: WeeklyAnswer[];
  seenByTrainer: boolean;
  minutesAgo: number;
};

export type CommunityPost = {
  id: ID;
  clientId: ID;
  presetId: string;
  detail?: string; // e.g. the session name or "2 kg"
  at: string;
  minutesAgo: number;
  reactions: Record<string, ID[]>; // emoji -> client ids
};

export type InPersonSession = {
  id: ID;
  clientId: ID;
  date: string; // ISO date
  time: string; // "10:00"
  place: string;
};
