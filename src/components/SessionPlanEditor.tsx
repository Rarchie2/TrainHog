import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { prescription } from '@/data/format';
import { useStore } from '@/data/store';
import { canJoin, effortLabel, groupLabel, groups, isWarmUp, sectionLabel, sectionOf } from '@/data/structure';
import type { SessionExercise, SessionKind } from '@/data/types';
import { fonts, radius, TOUCH } from '@/theme';
import { Icon } from './Icon';
import { NumbersEditor } from './NumbersEditor';
import { Body, BodyBold, Button, Card, Chip, H3, Small, Tag, useUI } from './ui';

// The session as one numbered list, in the order the client does it.
// The warm up sits at the top; everything else follows in number order.
// Tap a number to move an exercise to another place in the list.
// Used to build a session, and to change one for a single client or day.
export function SessionPlanEditor({ items, onChange, kind, title = 'Session plan', requireWarmUp }: {
  items: SessionExercise[];
  onChange: (next: SessionExercise[]) => void;
  kind: SessionKind;
  title?: string;
  requireWarmUp?: boolean;
}) {
  const st = useStore();
  const { c } = useUI();
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const hasWarmUp = items.some(isWarmUp);
  const [asWarmUp, setAsWarmUp] = useState(!hasWarmUp);
  const g = groups(items);
  const minutes = Math.max(5, Math.round(items.reduce((t, x, i) => t + x.sets * (45 + (g[i] && g[i]!.index < g[i]!.size ? 0 : x.restSec)), 0) / 60));
  const query = q.trim().toLowerCase();
  const matches = query
    ? st.exercises
        .filter((e) => e.name.toLowerCase().includes(query) || e.tags.some((t) => t.includes(query)) || (e.category ?? '').toLowerCase().includes(query))
        .sort((a, b) => Number(!a.name.toLowerCase().startsWith(query)) - Number(!b.name.toLowerCase().startsWith(query)) || a.name.localeCompare(b.name))
        .slice(0, 25)
    : [];
  const exact = st.exercises.some((e) => e.name.trim().toLowerCase() === query);

  const update = (i: number, patch: Partial<SessionExercise>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const moveTo = (from: number, to: number) => {
    if (from === to) return setMoving(null);
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
    setMoving(null);
    setOpenRow(openRow === from ? to : null);
  };
  const add = (exerciseId: string) => {
    const warm = asWarmUp;
    const x: SessionExercise = { exerciseId, section: warm ? 'mobility' : undefined, sets: warm ? 1 : 3, reps: '10', restSec: warm ? 0 : 60 };
    // A warm up goes after the other warm ups; anything else goes on the end.
    let at = items.length;
    if (warm) {
      const last = items.map(isWarmUp).lastIndexOf(true);
      at = last + 1;
    }
    onChange([...items.slice(0, at), x, ...items.slice(at)]);
    setQ('');
    if (warm) setAsWarmUp(true);
  };

  const row = (x: SessionExercise, i: number) => {
    const e = st.exercises.find((y) => y.id === x.exerciseId);
    const info = g[i];
    const midGroup = info && info.index < info.size;
    const open = openRow === i;
    const rest = midGroup ? 0 : x.restSec;
    const part = sectionOf(x);
    const summary = [prescription(x), x.tempo ? `tempo ${x.tempo}` : null, effortLabel(x), x.dropSet ? 'drop set' : null, rest ? `rest ${rest}s` : 'no rest'].filter(Boolean).join(' · ');
    return (
      <View key={i} style={{ gap: 10, paddingTop: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Number ${i + 1}. Tap to move ${e?.name ?? 'this exercise'}`}
            onPress={() => setMoving(moving === i ? null : i)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 54, minHeight: TOUCH, paddingHorizontal: 8, borderRadius: radius.md, borderWidth: 1.5, borderColor: moving === i ? c.brand : c.line, backgroundColor: moving === i ? c.brandSoft : c.surface, justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fonts.heavy, color: c.brandText, fontSize: 17 }}>{i + 1}</Text>
            <View style={{ transform: [{ rotate: moving === i ? '-90deg' : '90deg' }] }}>
              <Icon name="chev" size={14} color={c.muted} />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <BodyBold>{e?.name ?? 'Exercise'}</BodyBold>
            <Small>
              {info ? `${groupLabel(info)} · ` : ''}
              {summary}
            </Small>
            {part !== 'main' ? (
              <View style={{ flexDirection: 'row' }}>
                <Tag label={isWarmUp(x) ? 'Warm up' : sectionLabel(part, kind)} tone={isWarmUp(x) ? 'ok' : 'neutral'} />
              </View>
            ) : null}
          </View>
          <Button small variant={open ? 'primary' : 'ghost'} title={open ? 'Done' : 'Edit'} onPress={() => setOpenRow(open ? null : i)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${e?.name ?? 'exercise'}`}
            onPress={() => {
              onChange(items.filter((_, j) => j !== i));
              setOpenRow(null);
              setMoving(null);
            }}
            style={{ minWidth: 36, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="x" size={20} color={c.muted} />
          </Pressable>
        </View>
        {moving === i ? (
          <View style={{ gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: c.surface2 }}>
            <Small>Move {e?.name ?? 'this exercise'} to number</Small>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {items.map((_, n) => (
                <Chip key={n} label={String(n + 1)} on={n === i} onPress={() => moveTo(i, n)} />
              ))}
            </View>
          </View>
        ) : null}
        {open ? (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Small>Part of the</Small>
              <Chip label="Warm up" on={isWarmUp(x)} onPress={() => update(i, { section: 'mobility' })} />
              <Chip label="Main session" on={part === 'main'} onPress={() => update(i, { section: undefined })} />
              <Chip label="Cool down" on={part === 'cooldown'} onPress={() => update(i, { section: 'cooldown' })} />
            </View>
            <NumbersEditor
              x={x}
              name={e?.name ?? 'this exercise'}
              kind={kind}
              onChange={(patch) => update(i, patch)}
              restNote={midGroup ? `No rest after this one: go straight to the next exercise in the ${info!.kind}.` : undefined}
            />
            {canJoin(items, i) ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <Small>Join to number {i + 2}</Small>
                <Chip label="Superset" on={x.join === 'superset'} onPress={() => update(i, { join: x.join === 'superset' ? undefined : 'superset' })} />
                <Chip label="Circuit" on={x.join === 'circuit'} onPress={() => update(i, { join: x.join === 'circuit' ? undefined : 'circuit' })} />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const input = { minHeight: 50, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.md, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 16, color: c.ink, backgroundColor: c.surface } as const;

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <H3>{title}</H3>
        {items.length ? <Small>About {minutes} min</Small> : null}
      </View>
      {items.length === 0 ? <Body>Start with the warm up: search for an exercise below and tap it to add it. Then add the rest of the session in order.</Body> : null}
      {requireWarmUp && items.length > 0 && !hasWarmUp ? <Tag label="Every session needs a warm up. Add one below." tone="warn" icon="alert" /> : null}
      {items.map(row)}
      <View style={{ gap: 8, paddingTop: 12, borderTopWidth: items.length ? 1 : 0, borderTopColor: c.line }}>
        <BodyBold>Add an exercise</BodyBold>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Small>Add as</Small>
          <Chip label="Warm up" on={asWarmUp} onPress={() => setAsWarmUp(true)} />
          <Chip label="Main session" on={!asWarmUp} onPress={() => setAsWarmUp(false)} />
        </View>
        <TextInput value={q} onChangeText={setQ} placeholder="Search, e.g. squat, row, glutes" placeholderTextColor={c.muted} style={input} accessibilityLabel="Search exercises" />
        {matches.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={`Add ${e.name}`}
            onPress={() => add(e.id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line, opacity: pressed ? 0.8 : 1 })}
          >
            <View style={{ flex: 1 }}>
              <BodyBold>{e.name}</BodyBold>
              {e.tags.length ? <Small numberOfLines={1}>{e.tags.slice(0, 4).join(', ')}</Small> : null}
            </View>
            <Icon name="plus" size={22} color={c.brandText} />
          </Pressable>
        ))}
        {query && !exact ? (
          <Button
            small
            variant="ghost"
            icon="plus"
            title={`Add "${q.trim()}" as a new exercise`}
            onPress={() => {
              const e = st.addExercise({ name: q.trim().replace(/^./, (ch) => ch.toUpperCase()), category: asWarmUp ? 'Dynamic stretches' : undefined, coachingNotes: '' });
              add(e.id);
            }}
          />
        ) : null}
        {!query ? <Small>{st.exercises.length} exercises in your library. Type a name or a muscle to find one.</Small> : null}
      </View>
    </Card>
  );
}
