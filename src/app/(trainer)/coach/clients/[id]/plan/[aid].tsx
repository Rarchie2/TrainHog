import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { SessionPlanEditor } from '@/components/SessionPlanEditor';
import { Body, BodyBold, Button, Page, Small, Tag, Title, useUI } from '@/components/ui';
import { useLookups, useStore } from '@/data/store';
import type { SessionExercise } from '@/data/types';
import { TOUCH } from '@/theme';
import { goBack } from '@/data/nav';

// Hogan changes a session for one client: swap, add, remove or reorder
// exercises and set their own numbers, without changing it for anyone else.
export default function ClientPlan() {
  const { id, aid } = useLocalSearchParams<{ id: string; aid: string }>();
  const st = useStore();
  const { session, planFor } = useLookups();
  const { c } = useUI();
  const who = st.clients.find((x) => x.id === id);
  const assignment = st.assignments.find((a) => a.id === aid);
  const [items, setItems] = useState<SessionExercise[]>(() => (who && assignment ? planFor(who.id, assignment.sessionId, '').map((x) => ({ ...x })) : []));
  const [saved, setSaved] = useState(false);
  if (!who || !assignment) return <Page><Body>That session could not be found.</Body></Page>;
  const s = session(assignment.sessionId);

  return (
    <Page maxWidth={860}>
      <Pressable accessibilityRole="button" onPress={() => goBack(`/coach/clients/${who.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, alignSelf: 'flex-start' }}>
        <Icon name="back" size={22} color={c.brandText} />
        <BodyBold color={c.brandText}>{who.firstName}</BodyBold>
      </Pressable>
      <View style={{ gap: 4 }}>
        <Title>
          Edit {s.name} for {who.firstName}
        </Title>
        <Small>Only {who.firstName} sees these changes. The preset session stays the same for everyone else.</Small>
      </View>
      <SessionPlanEditor items={items} onChange={(next) => {
          setItems(next);
          setSaved(false);
        }} kind={s.kind ?? 'weights'} title={`${who.firstName}'s version`} />
      <View style={{ gap: 10 }}>
        <Button
          full
          icon="check"
          title={`Save ${who.firstName}'s version`}
          onPress={() => {
            st.setPlan(assignment.id, items);
            setSaved(true);
          }}
        />
        {saved ? <Tag label={`Saved. ${who.firstName} sees the changes next time they open the session.`} tone="ok" icon="check" /> : null}
      </View>
    </Page>
  );
}
