import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, BodyBold, Button, Card, Eyebrow, H3, LevelBars, Meta, Page, Small, Tag, Thumb, Title, useLayout, useUI } from '@/components/ui';
import { prescription } from '@/data/format';
import { useLookups, useMe, useStore } from '@/data/store';
import { bySection, effortLabel, groupLabel, groups, sectionLabel } from '@/data/structure';
import { TOUCH } from '@/theme';
import { goBackInHistory } from '@/data/nav';

export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const st = useStore();
  const { session, exercise, planFor, sessionVideo } = useLookups();
  const { c } = useUI();
  const { size } = useLayout();
  const s = session(id);
  if (!s) return <Page><Body>That session could not be found.</Body></Page>;
  const assignment = st.assignments.find((a) => a.clientId === me.id && a.sessionId === id);
  const plan = planFor(me.id, s.id);
  const g = groups(plan);

  const overview = (
    <Card>
      <Thumb label={s.name} videoUrl={sessionVideo(s.id)} />
      {s.programme ? <Eyebrow color={c.brandText}>{s.phase ? `${s.programme} · phase ${s.phase}` : s.programme}</Eyebrow> : null}
      <Title>{s.name}</Title>
      <Body>{s.purpose}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
        <Meta icon="clock" text={`${s.minutes} min`} />
        <Meta icon="dumbbell" text={s.equipment} />
        <LevelBars level={s.level} />
      </View>
      {s.safetyNote ? (
        <View style={{ flexDirection: 'row', gap: 8, backgroundColor: c.warnSoft, padding: 12, borderRadius: 12 }}>
          <Icon name="alert" size={20} color={c.warn} />
          <Body style={{ flex: 1 }}>{s.safetyNote}</Body>
        </View>
      ) : null}
      <Button full icon="play" title="Start session" onPress={() => router.navigate(`/workout/${s.id}`)} />
      {assignment ? (
        <Button
          full
          variant="ghost"
          icon={assignment.favourite ? 'starFilled' : 'star'}
          title={assignment.favourite ? 'In your favourites' : 'Add to favourites'}
          onPress={() => st.toggleFavourite(assignment.id)}
        />
      ) : null}
    </Card>
  );

  const list = (
    <Card>
      <H3>{plan.length} exercises</H3>
      <Small>Gym busy? You can do them in any order. Tap "Change order" during the session.</Small>
      {assignment?.plan ? <Tag label="Numbers set for you by Hogan" icon="check" tone="ok" /> : null}
      {bySection(plan).map((part) => (
        <View key={part.id} style={{ gap: 4 }}>
          <Eyebrow color={c.brandText}>{sectionLabel(part.id, s.kind)}</Eyebrow>
          {part.rows.map(({ x, i }) => {
            const e = exercise(x.exerciseId);
            const info = g[i];
            const extra = [x.tempo ? `Tempo ${x.tempo}` : null, effortLabel(x)].filter(Boolean).join(' · ');
            return (
              <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.line }}>
                <Thumb label={e.name} width={92} compact videoUrl={e.videoUrl} playable />
                <View style={{ flex: 1, gap: 2 }}>
                  <BodyBold>
                    {info ? `${info.letter}${info.index}` : i + 1}. {e.name}
                  </BodyBold>
                  <Small>{prescription(x)}</Small>
                  {extra ? <Small>{extra}</Small> : null}
                  {info || x.dropSet ? (
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {info ? <Tag label={groupLabel(info)} tone="brand" /> : null}
                      {x.dropSet ? <Tag label="Drop set" tone="warn" /> : null}
                    </View>
                  ) : null}
                  {x.note ? <Tag label={x.note} tone="warn" /> : null}
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </Card>
  );

  return (
    <Page maxWidth={1100}>
      <Pressable accessibilityRole="button" onPress={() => goBackInHistory('/sessions')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, alignSelf: 'flex-start' }}>
        <Icon name="back" size={22} color={c.brandText} />
        <BodyBold color={c.brandText}>My sessions</BodyBold>
      </Pressable>
      {size === 'compact' ? (
        <View style={{ gap: 16 }}>
          {overview}
          {list}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>{overview}</View>
          <View style={{ flex: 1.1 }}>{list}</View>
        </View>
      )}
    </Page>
  );
}
