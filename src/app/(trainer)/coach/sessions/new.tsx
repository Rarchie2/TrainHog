import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { DayPicker } from '@/components/Assign';
import { Icon } from '@/components/Icon';
import { SessionPlanEditor } from '@/components/SessionPlanEditor';
import { Body, BodyBold, Button, Card, Chip, H3, Page, Small, Tag, Title, useUI } from '@/components/ui';
import { goBack } from '@/data/nav';
import { useStore } from '@/data/store';
import { groups, isWarmUp, KIND_LABEL, KIND_SECTIONS, sectionOf } from '@/data/structure';
import type { Category, SessionExercise, SessionKind } from '@/data/types';
import { fonts, radius, TOUCH } from '@/theme';

// Hogan builds a session as one numbered list: the warm up first (every session
// has one), then the rest in the order the client does it. Sets the numbers,
// joins supersets and circuits, and assigns it.
// ?edit=<id> changes a session in place; ?from=<id> starts from a copy.
export default function NewSession() {
  const { from, edit, client } = useLocalSearchParams<{ from?: string; edit?: string; client?: string }>();
  const st = useStore();
  const { c } = useUI();
  const editing = st.sessions.find((x) => x.id === edit);
  const source = editing ?? st.sessions.find((x) => x.id === from);
  const [name, setName] = useState(editing ? editing.name : source ? `${source.name} (copy)` : '');
  const [programme, setProgramme] = useState(source?.programme ?? '');
  const [phase, setPhase] = useState<number | undefined>(source?.phase);
  const programmes = Array.from(new Set(st.sessions.map((x) => x.programme).filter((x): x is string => !!x))).sort();
  const [kind, setKind] = useState<SessionKind>(source?.kind ?? (source?.category === 'Cardio' ? 'cv' : 'weights'));
  const [items, setItems] = useState<SessionExercise[]>(() => source?.exercises.map((x) => ({ ...x })) ?? []);
  const [assignTo, setAssignTo] = useState<string[]>(client ? [client] : []);
  const [days, setDays] = useState<string[]>([]);
  const [saved, setSaved] = useState<string | null>(null);

  const hasWarmUp = items.some(isWarmUp);
  const g = groups(items);
  const minutes = Math.max(5, Math.round(items.reduce((t, x, i) => t + x.sets * (45 + (g[i] && g[i]!.index < g[i]!.size ? 0 : x.restSec)), 0) / 60));
  // A CV session has no CV warm up or finisher, so move those into the nearest part.
  const switchKind = (k: SessionKind) => {
    setKind(k);
    setItems(items.map((x) => (KIND_SECTIONS[k].includes(sectionOf(x)) ? x : { ...x, section: sectionOf(x) === 'cv-warmup' ? 'mobility' : undefined })));
  };
  const input = { minHeight: 50, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.md, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 16, color: c.ink, backgroundColor: c.surface } as const;

  if (saved) {
    return (
      <Page maxWidth={700}>
        <Card>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Icon name="check" size={24} color={c.ok} />
            <Title>Session saved</Title>
          </View>
          <Body>
            {saved} is in your library{assignTo.length ? ` and assigned to ${assignTo.length} client${assignTo.length > 1 ? 's' : ''}. They'll see it marked "New from Hogan".` : '.'}
          </Body>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Button small title="Back to sessions" onPress={() => goBack('/coach/sessions')} />
            {editing ? null : (
              <Button
                small
                variant="ghost"
                title="Build another"
                onPress={() => {
                  setSaved(null);
                  setName('');
                  setItems([]);
                  setAssignTo([]);
                  setDays([]);
                }}
              />
            )}
          </View>
        </Card>
      </Page>
    );
  }

  const builder = (
    <View style={{ gap: 16 }}>
      <Card>
        <H3>Session details</H3>
        <TextInput value={name} onChangeText={setName} placeholder="Session name, e.g. Lower body week 1" placeholderTextColor={c.muted} style={input} accessibilityLabel="Session name" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['weights', 'cv'] as SessionKind[]).map((k) => (
            <Chip key={k} label={KIND_LABEL[k]} on={kind === k} onPress={() => switchKind(k)} />
          ))}
        </View>
        <Small>Part of a phased programme? (optional)</Small>
        <TextInput value={programme} onChangeText={setProgramme} placeholder="Programme name, e.g. Shoulder mobility" placeholderTextColor={c.muted} style={input} accessibilityLabel="Programme name" />
        {programmes.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {programmes.map((p) => (
              <Chip key={p} label={p} on={programme.trim() === p} onPress={() => setProgramme(programme.trim() === p ? '' : p)} />
            ))}
          </View>
        ) : null}
        {programme.trim() ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <Small>Phase</Small>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Chip key={n} label={String(n)} on={phase === n} onPress={() => setPhase(phase === n ? undefined : n)} />
            ))}
          </View>
        ) : null}
        {editing ? <Small>Clients you've given their own numbers for this session keep those numbers. Everyone else sees the changes.</Small> : null}
      </Card>
      {items.length === 0 && !editing ? (
        <Card tone="soft">
          <H3>Or start from a preset session</H3>
          <Small>Copies its warm up, exercises and numbers in, then change whatever you like.</Small>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {st.sessions.filter((x) => !x.archived).map((x) => (
              <Chip
                key={x.id}
                label={x.name}
                onPress={() => {
                  setItems(x.exercises.map((y) => ({ ...y })));
                  if (x.kind) setKind(x.kind);
                  if (!name.trim()) setName(`${x.name} (copy)`);
                }}
              />
            ))}
          </View>
        </Card>
      ) : null}
      <SessionPlanEditor items={items} onChange={setItems} kind={kind} requireWarmUp />
      {editing ? null : (
        <Card>
          <H3>Assign to (optional)</H3>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {st.clients
              .filter((x) => x.invite === 'joined')
              .map((x) => (
                <Chip
                  key={x.id}
                  label={`${x.firstName} ${x.lastName[0] ?? ''}.`}
                  on={assignTo.includes(x.id)}
                  onPress={() => setAssignTo(assignTo.includes(x.id) ? assignTo.filter((y) => y !== x.id) : [...assignTo, x.id])}
                />
              ))}
          </View>
          {assignTo.length ? (
            <>
              <Small>On which days?</Small>
              <DayPicker days={days} onChange={setDays} />
            </>
          ) : null}
        </Card>
      )}
      <Button
        full
        icon="check"
        title={!name.trim() ? 'Add a session name' : !hasWarmUp ? 'Add a warm up first' : editing ? 'Save changes' : 'Save session'}
        disabled={!name.trim() || !hasWarmUp}
        onPress={() => {
          const body = {
            name: name.trim(),
            // Clients see sessions by name and date, so the category is just kept in step with the kind.
            category: (kind === 'cv' ? 'Cardio' : source?.category && source.category !== 'Cardio' ? source.category : 'Strength') as Category,
            kind,
            minutes,
            equipment: source?.equipment ?? 'See exercises',
            level: source?.level ?? 1,
            purpose: source?.purpose ?? `${KIND_LABEL[kind]} from Hogan.`,
            safetyNote: source?.safetyNote,
            programme: programme.trim() || undefined,
            phase: programme.trim() ? phase : undefined,
            exercises: items,
          };
          if (editing) st.updateSession(editing.id, body);
          else st.saveSession(body, assignTo, days);
          setSaved(name.trim());
        }}
      />
    </View>
  );

  return (
    <Page maxWidth={860}>
      <Pressable accessibilityRole="button" onPress={() => goBack('/coach/sessions')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, alignSelf: 'flex-start' }}>
        <Icon name="back" size={22} color={c.brandText} />
        <BodyBold color={c.brandText}>Sessions</BodyBold>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Title>{editing ? `Edit ${editing.name}` : 'Build a session'}</Title>
        <Tag label={KIND_LABEL[kind]} tone="neutral" icon={kind === 'cv' ? 'heart' : 'dumbbell'} />
      </View>
      {builder}
    </Page>
  );
}
