import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { SessionPlanEditor } from '@/components/SessionPlanEditor';
import { Body, BodyBold, Button, Page, Small, Tag, Title, useUI } from '@/components/ui';
import { longDate } from '@/data/sample';
import { useLookups, useStore } from '@/data/store';
import type { SessionExercise } from '@/data/types';
import { TOUCH } from '@/theme';
import { goBack } from '@/data/nav';

// Hogan changes a session for one client on one day: one more rep, a bit
// more weight, a faster pace. The session itself, and every other day, stay
// the same, so there's no need to build a new session for a small change.
export default function DayPlan() {
  const { id, date, session: sessionId } = useLocalSearchParams<{ id: string; date: string; session: string }>();
  const st = useStore();
  const { session, planFor } = useLookups();
  const { c } = useUI();
  const who = st.clients.find((x) => x.id === id);
  const row = st.planned.find((p) => p.clientId === id && p.sessionId === sessionId && p.date === date);
  const [items, setItems] = useState<SessionExercise[]>(() => (who ? planFor(who.id, sessionId, date).map((x) => ({ ...x })) : []));
  const [saved, setSaved] = useState(false);
  const s = session(sessionId);
  if (!who || !s || !date) return <Page><Body>That session could not be found.</Body></Page>;
  const day = new Date(date + 'T12:00:00');
  const back = () => goBack(`/coach/clients/${who.id}/calendar?week=${date}`);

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
      <SessionPlanEditor items={items} onChange={(next) => {
          setItems(next);
          setSaved(false);
        }} kind={s.kind ?? 'weights'} title={`${who.firstName}'s version`} />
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
        {saved ? <Tag label={`Saved. ${who.firstName} sees this version on that day.`} tone="ok" icon="check" /> : null}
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
