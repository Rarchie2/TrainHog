// Reads and writes the real database. The store keeps working the same way
// as the demo: it updates the screen straight away, then saves here.
import { supabase } from './backend';
import { readDeloads } from './deload';
import { agoLabel } from './format';
import { isoDate, relativeLabel } from './sample';
import type {
  Business,
  Assignment,
  BodyweightEntry,
  CheckIn,
  Client,
  CommunityPost,
  DiaryEntry,
  Exercise,
  ExerciseChange,
  ID,
  InPersonSession,
  PlannedSession,
  LiftEntry,
  Message,
  PainReport,
  Reply,
  Session,
  SessionExercise,
  SessionLog,
  WeeklyAnswer,
  WeeklyCheckIn,
  CalendarNote,
  DailyGoal,
  DeloadWeek,
  GoalDay,
} from './types';

export type Account = { userId: ID; email: string; trainer: boolean; clientId?: ID; businessId?: ID };

export type LoadedData = {
  business: Business | null;
  clients: Client[];
  exercises: Exercise[];
  sessions: Session[];
  assignments: Assignment[];
  logs: SessionLog[];
  pain: PainReport[];
  diary: DiaryEntry[];
  replies: Reply[];
  messages: Message[];
  bodyweights: BodyweightEntry[];
  lifts: LiftEntry[];
  weekly: WeeklyCheckIn[];
  posts: CommunityPost[];
  inPerson: InPersonSession[];
  planned: PlannedSession[];
  goalDays: GoalDay[];
};

type Row = Record<string, any>;

const minutesSince = (ts: string) => Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 60000));
const daysSince = (iso: string) => {
  const a = new Date(iso + 'T12:00:00').getTime();
  const b = new Date(isoDate(new Date()) + 'T12:00:00').getTime();
  return Math.round((b - a) / 86400000);
};
const dateLabel = (iso: string) => relativeLabel(daysSince(iso));
const initials = (f: string, l: string) => `${f[0] ?? ''}${l[0] ?? ''}`.toUpperCase();

// Links this login to its trainer invite or client record (by email).
export async function claimAccount(): Promise<Account | null> {
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { error } = await supabase.rpc('claim_account');
  if (error) throw error;
  // Record that this person opened the app, for their trainer's "Last active".
  // Harmless no-op for trainers; ignored until migration 0009 is applied.
  await supabase.rpc('touch_last_seen').then(() => undefined, () => undefined);
  const [{ data: tr }, { data: cl }] = await Promise.all([
    supabase.from('trainers').select('business_id').eq('user_id', auth.user.id).limit(1),
    supabase.from('clients').select('id, business_id').eq('user_id', auth.user.id).limit(1),
  ]);
  return {
    userId: auth.user.id,
    email: auth.user.email ?? '',
    trainer: !!tr?.length,
    clientId: cl?.[0]?.id,
    businessId: tr?.[0]?.business_id ?? cl?.[0]?.business_id,
  };
}

async function all(table: string, order?: string): Promise<Row[]> {
  let q = supabase!.from(table).select('*');
  if (order) q = q.order(order, { ascending: false });
  const { data, error } = await q;
  if (error) throw new Error(`${table}: ${error.message}`);
  return data ?? [];
}

// Everything this person may see (the database's rules do the filtering).
export async function loadAll(account: Account): Promise<LoadedData> {
  const [clients, priv, members, exercises, sessions, assignments, logs, pain, diary, replies, messages, bodyweights, lifts, weekly, posts, reactions, inPerson, planned, businesses, goalDays] =
    await Promise.all([
      all('clients'),
      account.trainer ? all('client_private') : Promise.resolve([]),
      all('community_members'),
      all('exercises'),
      all('sessions'),
      all('assignments'),
      all('session_logs', 'created_at'),
      all('pain_reports', 'created_at'),
      all('diary_entries', 'created_at'),
      all('replies'),
      all('messages', 'created_at'),
      all('bodyweights'),
      all('lifts'),
      all('weekly_checkins', 'created_at'),
      all('community_posts', 'created_at'),
      all('post_reactions'),
      all('in_person'),
      all('planned_sessions'),
      all('businesses'),
      all('goal_days').catch(() => []), // empty until migration 0006 is applied
    ]);

  // "Last active" is the latest thing the client did: opened the app, logged
  // a session, reported pain, wrote in the diary, did a check-in or ticked a
  // daily goal. (Before, only sessions counted, so an active client could
  // look like they'd gone quiet.)
  const lastSeen = new Map<string, number>();
  const seen = (clientId: string, ts?: string | null) => {
    const t = ts ? new Date(ts).getTime() : NaN;
    if (!clientId || Number.isNaN(t)) return;
    if (t > (lastSeen.get(clientId) ?? 0)) lastSeen.set(clientId, t);
  };
  clients.forEach((c) => seen(c.id, c.last_seen_at));
  [logs, pain, diary, weekly].forEach((rows) => rows.forEach((r) => seen(r.client_id, r.created_at)));
  goalDays.forEach((g) => seen(g.client_id, g.updated_at));
  const notes = new Map(priv.map((p) => [p.client_id, p.trainer_notes as string]));

  const mapClient = (c: Row): Client => {
    const last = lastSeen.get(c.id);
    const mins = last ? minutesSince(new Date(last).toISOString()) : undefined;
    return {
      id: c.id,
      businessId: c.business_id,
      firstName: c.first_name,
      lastName: c.last_name,
      initials: initials(c.first_name, c.last_name),
      contact: c.contact || c.email || '',
      ageGroup: c.age_group,
      goals: c.goals,
      conditions: c.conditions,
      trainerNotes: notes.get(c.id) ?? '',
      programme: c.programme,
      easyView: c.easy_view,
      invite: c.invite,
      lastActive: mins === undefined ? (c.invite === 'joined' ? 'Not opened the app yet' : 'Not joined yet') : agoLabel(mins),
      daysSinceActive: mins === undefined ? 99 : Math.floor(mins / 1440),
      goalType: c.goal_type ?? undefined,
      planWeeks: c.plan_weeks ?? undefined,
      planStart: c.plan_start ?? undefined,
      community: c.community,
      dailyGoals: c.daily_goals ?? [],
      deloadWeeks: readDeloads(c.deload_weeks),
      calendarNotes: Array.isArray(c.calendar_notes) ? c.calendar_notes : [], // empty until migration 0007
    };
  };
  const mapped = clients.map(mapClient);
  // Other clients in the community feed: first name and initials only.
  members
    .filter((m) => !mapped.some((c) => c.id === m.id))
    .forEach((m) =>
      mapped.push({ id: m.id, businessId: m.business_id, firstName: m.first_name, lastName: '', initials: m.initials, contact: '', ageGroup: 'adult', goals: '', conditions: '', trainerNotes: '', programme: '', easyView: false, invite: 'joined', lastActive: '', daysSinceActive: 0, community: true }),
    );

  const reactionMap = new Map<string, Record<string, ID[]>>();
  reactions.forEach((r) => {
    const m = reactionMap.get(r.post_id) ?? {};
    m[r.emoji] = [...(m[r.emoji] ?? []), r.client_id];
    reactionMap.set(r.post_id, m);
  });

  const b = businesses.find((x) => x.id === account.businessId) ?? businesses[0];
  return {
    business: b
      ? { id: b.id, name: b.name, trainerName: b.trainer_name, town: b.town ?? '', brandColor: b.brand_color ?? '', theme: b.theme ?? undefined, logo: b.logo ?? undefined }
      : null,
    clients: mapped,
    exercises: exercises.map((e) => ({
      id: e.id,
      businessId: e.business_id,
      name: e.name,
      category: e.category ?? undefined,
      videoUrl: e.video_url ?? undefined,
      videoCredit: e.video_credit ?? undefined,
      videoLength: e.video_length,
      coachingNotes: e.coaching_notes,
      steps: e.steps ?? [],
      easier: e.easier ?? undefined,
      harder: e.harder ?? undefined,
      tags: e.tags ?? [],
    })),
    sessions: sessions.map((s) => ({
      id: s.id,
      businessId: s.business_id,
      name: s.name,
      category: s.category,
      kind: s.kind ?? undefined,
      programme: s.programme ?? undefined,
      phase: s.phase ?? undefined,
      minutes: s.minutes,
      equipment: s.equipment,
      level: s.level,
      purpose: s.purpose,
      safetyNote: s.safety_note ?? undefined,
      exercises: s.exercises ?? [],
      archived: s.archived || undefined,
      updated: agoLabel(minutesSince(s.updated_at)).replace('min ago', 'minutes ago'),
    })),
    assignments: assignments.map((a) => ({
      id: a.id,
      clientId: a.client_id,
      sessionId: a.session_id,
      days: a.days ?? [],
      favourite: a.favourite,
      isNew: a.is_new,
      plan: a.plan ?? undefined,
      createdOn: a.created_at ? isoDate(new Date(a.created_at)) : undefined,
    })),
    logs: logs.map((l) => ({
      id: l.id,
      clientId: l.client_id,
      sessionId: l.session_id,
      date: l.date,
      dateLabel: dateLabel(l.date),
      completedExerciseIds: l.completed_exercise_ids ?? [],
      changes: l.changes ?? undefined,
      checkIn: l.check_in ?? undefined,
      seenByTrainer: l.seen_by_trainer,
      minutesAgo: minutesSince(l.created_at),
    })),
    pain: pain.map((p) => ({
      id: p.id,
      clientId: p.client_id,
      sessionLogId: p.session_log_id ?? undefined,
      area: p.area,
      side: p.side,
      view: p.view,
      severity: p.severity,
      type: p.type,
      when: p.when_text,
      status: p.status,
      at: agoLabel(minutesSince(p.created_at)),
      minutesAgo: minutesSince(p.created_at),
      redFlag: p.red_flag,
    })),
    diary: diary.map((d) => ({ id: d.id, clientId: d.client_id, date: d.date, dateLabel: dateLabel(d.date), text: d.text })),
    replies: replies.map((r) => ({ id: r.id, targetId: r.target_id, text: r.text, at: agoLabel(minutesSince(r.created_at)) })),
    messages: messages.map((m) => ({ id: m.id, clientId: m.client_id, text: m.text, at: agoLabel(minutesSince(m.created_at)) })),
    bodyweights: bodyweights.map((b) => ({ clientId: b.client_id, date: b.date, kg: Number(b.kg) })),
    lifts: lifts.map((l) => ({ clientId: l.client_id, exerciseId: l.exercise_id, date: l.date, kg: Number(l.kg) })),
    weekly: weekly.map((w) => ({
      id: w.id,
      clientId: w.client_id,
      date: w.date,
      dateLabel: dateLabel(w.date),
      answers: w.answers ?? [],
      seenByTrainer: w.seen_by_trainer,
      minutesAgo: minutesSince(w.created_at),
    })),
    posts: posts.map((p) => ({
      id: p.id,
      clientId: p.client_id,
      presetId: p.preset_id,
      detail: p.detail ?? undefined,
      at: agoLabel(minutesSince(p.created_at)),
      minutesAgo: minutesSince(p.created_at),
      reactions: reactionMap.get(p.id) ?? {},
    })),
    inPerson: inPerson.map((i) => ({ id: i.id, clientId: i.client_id, date: i.date, time: i.time, place: i.place })),
    goalDays: goalDays.map((x) => ({ clientId: x.client_id, date: x.day, hits: x.hits ?? {} })),
    planned: planned.map((x) => ({ id: x.id, clientId: x.client_id, sessionId: x.session_id, date: x.date, position: x.position ?? 0, plan: x.plan ?? undefined })),
  };
}

// ---------------------------------------------------------------- writes
// Each returns a promise; the store reports any failure on screen.

const db = () => supabase!;
const ok = async (p: PromiseLike<{ error: { message: string } | null }>, what: string) => {
  const { error } = await p;
  if (error) throw new Error(`Couldn't save ${what}: ${error.message}`);
};
const exList = (x: SessionExercise[]) => x;

export const save = {
  log: (b: ID, l: SessionLog) =>
    ok(db().from('session_logs').insert({ id: l.id, business_id: b, client_id: l.clientId, session_id: l.sessionId, date: l.date, completed_exercise_ids: l.completedExerciseIds, changes: l.changes ?? null }), 'the session'),
  checkIn: (logId: ID, checkIn: CheckIn) => ok(db().from('session_logs').update({ check_in: checkIn, seen_by_trainer: false }).eq('id', logId), 'the check-in'),
  pain: (b: ID, p: PainReport) =>
    ok(
      db().from('pain_reports').insert({ id: p.id, business_id: b, client_id: p.clientId, session_log_id: p.sessionLogId ?? null, area: p.area, side: p.side, view: p.view, severity: p.severity, type: p.type, when_text: p.when, red_flag: !!p.redFlag }),
      'the pain report',
    ),
  diary: (b: ID, d: DiaryEntry) => ok(db().from('diary_entries').insert({ id: d.id, business_id: b, client_id: d.clientId, date: d.date, text: d.text }), 'the diary note'),
  logSeen: (id: ID) => ok(db().from('session_logs').update({ seen_by_trainer: true }).eq('id', id), 'seen'),
  painStatus: (id: ID, status: PainReport['status']) => ok(db().from('pain_reports').update({ status }).eq('id', id), 'seen'),
  reply: (b: ID, clientId: ID, r: Reply) => ok(db().from('replies').insert({ id: r.id, business_id: b, client_id: clientId, target_id: r.targetId, text: r.text }), 'the reply'),
  message: (b: ID, m: Message) => ok(db().from('messages').insert({ id: m.id, business_id: b, client_id: m.clientId, text: m.text }), 'the message'),
  assignment: (b: ID, a: Assignment) =>
    ok(db().from('assignments').upsert({ id: a.id, business_id: b, client_id: a.clientId, session_id: a.sessionId, days: a.days, favourite: !!a.favourite, is_new: !!a.isNew, plan: a.plan ?? null }), 'the assignment'),
  plan: (b: ID, rows: PlannedSession[]) =>
    ok(db().from('planned_sessions').insert(rows.map((x) => ({ id: x.id, business_id: b, client_id: x.clientId, session_id: x.sessionId, date: x.date, position: x.position, plan: x.plan ?? null }))), 'the calendar'),
  branding: (b: ID, theme: Business['theme'] | null, logo: string | null) => ok(db().from('businesses').update({ theme, logo }).eq('id', b), 'the branding'),
  dayPlan: (id: ID, plan: SessionExercise[] | null) => ok(db().from('planned_sessions').update({ plan }).eq('id', id), 'the change'),
  unplan: (id: ID) => ok(db().from('planned_sessions').delete().eq('id', id), 'the calendar'),
  unassign: (id: ID) => ok(db().from('assignments').delete().eq('id', id), 'the change'),
  session: (b: ID, s: Session) =>
    ok(
      db().from('sessions').upsert({ id: s.id, business_id: b, name: s.name, category: s.category, kind: s.kind ?? null, programme: s.programme ?? null, phase: s.phase ?? null, minutes: s.minutes, equipment: s.equipment, level: s.level, purpose: s.purpose, safety_note: s.safetyNote ?? null, exercises: exList(s.exercises), updated_at: new Date().toISOString(), ...(s.archived ? { archived: true } : {}) }),
      'the session',
    ),
  // Deleting a session also takes it off every client's plan and calendar.
  deleteSession: (id: ID) => ok(db().from('sessions').delete().eq('id', id), 'the delete'),
  // Hidden, kept for history: only the plan and calendar from today on go.
  archiveSession: async (id: ID, fromDate: string) => {
    await ok(db().from('sessions').update({ archived: true }).eq('id', id), 'the delete');
    await ok(db().from('assignments').delete().eq('session_id', id), 'the delete');
    await ok(db().from('planned_sessions').delete().eq('session_id', id).gte('date', fromDate), 'the delete');
  },
  // Deleting a client deletes everything that belongs to them (the database cascades).
  deleteClient: (id: ID) => ok(db().from('clients').delete().eq('id', id), 'the delete'),
  exercise: (b: ID, e: Exercise) =>
    ok(
      db().from('exercises').upsert({ id: e.id, business_id: b, name: e.name, category: e.category ?? null, video_url: e.videoUrl ?? null, video_credit: e.videoCredit ?? null, video_length: e.videoLength, coaching_notes: e.coachingNotes, steps: e.steps, easier: e.easier ?? null, harder: e.harder ?? null, tags: e.tags }),
      'the exercise',
    ),
  client: async (b: ID, c: Client, email?: string) => {
    await ok(
      db().from('clients').insert({ id: c.id, business_id: b, email: email ?? null, first_name: c.firstName, last_name: c.lastName, contact: c.contact, easy_view: c.easyView, invite: 'sent', goals: c.goals, conditions: c.conditions, programme: c.programme }),
      'the client',
    );
    await ok(db().from('client_private').insert({ client_id: c.id, business_id: b, trainer_notes: c.trainerNotes }), 'the client');
  },
  goalDay: (b: ID, g: GoalDay) =>
    ok(db().from('goal_days').upsert({ business_id: b, client_id: g.clientId, day: g.date, hits: g.hits, updated_at: new Date().toISOString() }, { onConflict: 'client_id,day' }), 'your goals'),
  clientFields: (id: ID, fields: { easy_view?: boolean; community?: boolean; daily_goals?: DailyGoal[]; deload_weeks?: DeloadWeek[]; calendar_notes?: CalendarNote[]; goals?: string; conditions?: string }) =>
    ok(db().from('clients').update(fields).eq('id', id), 'the setting'),
  trainerNotes: (b: ID, clientId: ID, notes: string) =>
    ok(db().from('client_private').upsert({ client_id: clientId, business_id: b, trainer_notes: notes }, { onConflict: 'client_id' }), 'the notes'),
  weekly: (b: ID, w: WeeklyCheckIn, answers: WeeklyAnswer[]) =>
    ok(db().from('weekly_checkins').insert({ id: w.id, business_id: b, client_id: w.clientId, date: w.date, answers }), 'the weekly check-in'),
  bodyweight: (b: ID, x: BodyweightEntry) => ok(db().from('bodyweights').upsert({ business_id: b, client_id: x.clientId, date: x.date, kg: x.kg }, { onConflict: 'client_id,date' }), 'the weigh-in'),
  weeklySeen: (id: ID) => ok(db().from('weekly_checkins').update({ seen_by_trainer: true }).eq('id', id), 'seen'),
  post: (b: ID, p: CommunityPost) => ok(db().from('community_posts').insert({ id: p.id, business_id: b, client_id: p.clientId, preset_id: p.presetId, detail: p.detail ?? null }), 'the post'),
  react: (b: ID, postId: ID, clientId: ID, emoji: string, on: boolean) =>
    on
      ? ok(db().from('post_reactions').insert({ post_id: postId, client_id: clientId, business_id: b, emoji }), 'the reaction')
      : ok(db().from('post_reactions').delete().match({ post_id: postId, client_id: clientId, emoji }), 'the reaction'),
};

export type { ExerciseChange };
