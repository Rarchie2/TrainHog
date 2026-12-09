import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { NumbersEditor } from '@/components/NumbersEditor';
import { Body, BodyBold, Button, Card, Page, Small, Tag, Title, useUI } from '@/components/ui';
import { longDate } from '@/data/sample';
import { useLookups, useStore } from '@/data/store';
import { groupLabel, groups, sectionLabel, sectionOf } from '@/data/structure';
import type { SessionExercise } from '@/data/types';
import { fonts, TOUCH } from '@/theme';

// Hogan changes a session for one client on one day: one more rep, a bit
// more weight, a faster pace. The session itself, and every other day, stay
// the same, so there's no need to build a new session for a small change.
export default function DayPlan() {
  const { id, date, session: sessionId } = useLocalSearchParams<{ id: string; date: string; session: string }>();
  const st = useStore();
  const { exercise, session, planFor } = useLookups();
  const { c } = useUI();
  const who = st.clients.find((x) => x.id === id);
  const row = st.planned.find((p) => p.clientId === id && p.sessionId === sessionId && p.date === date);
  const [items, setItems] = useState<SessionExercise[]>(() => (who ? planFor(who.id, sessionId, date).map((x) => ({ ...x })) : []));
  const [saved, setSaved] = useState(false);
  const s = session(sessionId);
  if (!who || !s || !date) return <Page><Body>That session could not be found.</Body></Page>;
  const g = groups(items);
  const update = (i: number, patch: Partial<SessionExercise>) => {
    setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    setSaved(false);
  };
  const day = new Date(date + 'T12:00:00');
  const back = () => router.navigate({ pathname: '/coach/clients/[id]/calendar', params: { id: who.id, week: date } } as never);

  return (
    <Page maxWidth={860}>
      <Pressable accessibilityRole="button" onPress={back} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, alignSelf: 'flex-start' }}>
        <Icon name="back" size={22} color={c.brandText} />
        <BodyBold color={c.brandText}>{who.firstName}'s calendar</BodyBold>
      </Pressable>
      <View style={{ gap: 4 }}>
        <Title>
          {s.name}, {longDate(day)}
        </Title>
        <Small>
          Changes here are for {who.firstName} on this day only. The session stays the same for everyone else and on every other day.
        </Small>
        {row?.plan ? <Tag label="Already changed for this day" tone="warn" /> : null}
      </View>
      <Card>
        {items.map((x, i) => {
          const e = exercise(x.exerciseId);
          const info = g[i];
          return (
            <View key={i} style={{ gap: 10, paddingTop: i ? 14 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ fontFamily: fonts.heavy, color: c.brandText, fontSize: 16 }}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <BodyBold>{e.name}</BodyBold>
                  <Small>{[sectionLabel(sectionOf(x), s.kind), info ? groupLabel(info) : null].filter(Boolean).join(' · ')}</Small>
                </View>
              </View>
              <NumbersEditor x={x} name={e.name} kind={s.kind} onChange={(patch) => update(i, patch)} restNote={info && info.index < info.size ? `No rest: straight into the next exercise in the ${info.kind}.` : undefined} />
            </View>
          );
        })}
      </Card>
      <View style={{ gap: 10 }}>
        <Button
          full
          icon="check"
          title={`Save for ${longDate(day)}`}
          onPress={() => {
            st.setDayPlan(who.id, sessionId, date, items);
            setSaved(true);
          }}
        />
        {saved ? <Tag label={`Saved. ${who.firstName} sees these numbers on that day.`} tone="ok" icon="check" /> : null}
        {row?.plan ? (
          <Button
            full
            variant="ghost"
            title="Undo the changes for this day"
            onPress={() => {
              st.setDayPlan(who.id, sessionId, date, undefined);
              back();
            }}
          />
        ) : null}
      </View>
    </Page>
  );
}
