import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmDelete } from '@/components/Confirm';
import { Body, BodyBold, Button, Card, Columns, H3, IconBadge, Page, Small, Tag, Thumb, Title, useLayout, useUI } from '@/components/ui';
import { useLookups, useStore } from '@/data/store';
import { KIND_LABEL } from '@/data/structure';
import type { Session } from '@/data/types';

export default function CoachSessions() {
  const st = useStore();
  const { sessionVideo } = useLookups();
  const { size } = useLayout();
  const { c } = useUI();
  const [gone, setGone] = useState<string | null>(null);
  const live = st.sessions.filter((s) => !s.archived);
  // Programmes first, each in phase order, then single sessions. No categories:
  // a session is just its name.
  const byPhase = (a: Session, b: Session) => (a.phase ?? 99) - (b.phase ?? 99) || a.name.localeCompare(b.name);
  const programmes = Array.from(live.reduce((m, s) => (s.programme ? m.set(s.programme, [...(m.get(s.programme) ?? []), s]) : m), new Map<string, Session[]>()))
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, list]) => [name, [...list].sort(byPhase)] as const);
  const singles = live.filter((s) => !s.programme).sort((a, b) => a.name.localeCompare(b.name));
  const groups: (readonly [string, Session[]])[] = [...programmes, ...(singles.length ? [['Single sessions', singles] as const] : [])];
  const assignedCount = (id: string) => st.assignments.filter((a) => a.sessionId === id).length;

  return (
    <Page>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <Title>Sessions</Title>
          <Small>
            {live.length} ready-made sessions · {st.exercises.length} exercises in your library. Assign any of them as they are, or duplicate one to make next week's version.
          </Small>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
          <Button small variant="ghost" icon="list" title="Exercise library" onPress={() => router.navigate('/coach/sessions/exercises')} />
          {size === 'wide' ? null : <Button small variant="ghost" icon="star" title="Branding" onPress={() => router.navigate('/coach/branding')} />}
          <Button small icon="plus" title="Build a session" onPress={() => router.navigate('/coach/sessions/new')} />
        </View>
      </View>
      {gone ? <Tag label={gone} tone="ok" icon="check" /> : null}
      <Columns cols={size === 'wide' ? 3 : size === 'medium' ? 2 : 1} gap={18}>
        {groups.map(([group, list]) => (
          <Card key={group}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <IconBadge name={group === 'Single sessions' ? 'dumbbell' : 'cal'} size={36} />
              <H3 style={{ flex: 1 }}>{group}</H3>
              {group === 'Single sessions' ? null : <Button small icon="plus" title="Assign a phase" onPress={() => router.navigate({ pathname: '/coach/sessions/programme', params: { name: group } } as never)} />}
            </View>
            {list.map((s, i) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <Thumb label={s.name} width={84} compact videoUrl={sessionVideo(s.id)} />
                <View style={{ flex: 1 }}>
                  <BodyBold>{s.name}</BodyBold>
                  <Small>
                    {s.kind ? `${KIND_LABEL[s.kind]} · ` : ''}
                    {s.minutes} min · {s.exercises.length} exercises
                  </Small>
                  {s.programme && s.phase ? <Small>Phase {s.phase}</Small> : null}
                  <Small>Assigned to {assignedCount(s.id)} · edited {s.updated.toLowerCase()}</Small>
                  {s.updated === 'Just now' ? <Tag label="New" tone="warn" /> : null}
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    <Button small icon="plus" title="Assign" onPress={() => router.navigate(`/coach/sessions/assign?session=${s.id}`)} />
                    <Button small variant="ghost" title="Edit" onPress={() => router.navigate(`/coach/sessions/new?edit=${s.id}`)} />
                    <Button
                      small
                      variant="ghost"
                      title="Duplicate"
                      onPress={() => {
                        const id = st.duplicateSession(s.id);
                        if (id) router.navigate(`/coach/sessions/new?edit=${id}`);
                      }}
                    />
                    <Button small variant="ghost" title="Deload version" onPress={() => router.navigate(`/coach/sessions/deload?id=${s.id}`)} />
                    <ConfirmDelete
                      title="Delete"
                      confirm={`Yes, delete ${s.name}`}
                      warning={
                        assignedCount(s.id) || st.planned.some((p) => p.sessionId === s.id)
                          ? `This takes ${s.name} off every client's plan and calendar from today on. Sessions they've already done stay in their history.`
                          : `Delete ${s.name}? Sessions clients have already done stay in their history.`
                      }
                      onConfirm={() => {
                        st.deleteSession(s.id);
                        setGone(`Deleted ${s.name}.`);
                      }}
                    />
                  </View>
                </View>
              </View>
            ))}
          </Card>
        ))}
      </Columns>
      <Card tone="soft">
        <BodyBold>Preset sessions</BodyBold>
        <Body>Every session here is a preset. Assign it as it is, or tap "Edit for" a client after assigning to change it just for them.</Body>
      </Card>
    </Page>
  );
}
