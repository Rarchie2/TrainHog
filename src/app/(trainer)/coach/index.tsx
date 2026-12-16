import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CheckInItem, PainCard, WeeklyItem } from '@/components/CoachBits';
import { Icon } from '@/components/Icon';
import { Avatar, BodyBold, Button, Card, Eyebrow, H3, Mark, Page, SectionHead, Small, Tag, Title, useLayout, useUI } from '@/components/ui';
import { DAY_NAMES, isoDate, longDate } from '@/data/sample';
import { dayItems, greeting } from '@/data/selectors';
import { useLookups, useStore } from '@/data/store';
import { fonts } from '@/theme';
import { APP_NAME } from '@/config';

export default function Inbox() {
  const st = useStore();
  const { session } = useLookups();
  const { c } = useUI();
  const { size } = useLayout();
  const [nudged, setNudged] = useState<string[]>([]);

  const openPain = st.pain.filter((p) => p.status === 'new');
  const seenPain = st.pain.filter((p) => p.status !== 'new');
  const checkIns = st.logs.filter((l) => l.checkIn).sort((a, b) => Number(a.seenByTrainer) - Number(b.seenByTrainer) || a.minutesAgo - b.minutesAgo);
  const newCount = checkIns.filter((l) => !l.seenByTrainer).length;
  const joined = st.clients.filter((x) => x.invite === 'joined');
  const trainedThisWeek = new Set(st.logs.filter((l) => l.minutesAgo < 7 * 1440).map((l) => l.clientId)).size;
  const quiet = joined.filter((x) => x.daysSinceActive >= 7);
  // Sessions planned in the last 7 days that weren't done, newest first.
  const missed = joined.flatMap((x) =>
    Array.from({ length: 7 }, (_, n) => {
      const d = new Date();
      d.setDate(d.getDate() - 1 - n);
      const iso = isoDate(d);
      return dayItems(st, x.id, iso)
        .filter((it) => !it.done)
        .map((it) => ({ client: x, iso, label: n === 0 ? 'Yesterday' : longDate(d), session: it.session }));
    }).flat(),
  );
  const today = DAY_NAMES[new Date().getDay()];
  const due = st.assignments.filter((a) => a.days.includes(today) || a.days.includes('Daily'));
  const invites = st.clients.filter((x) => x.invite === 'sent' || x.invite === 'guardian-sent');

  const todayIso = isoDate(new Date());
  const inPersonToday = st.inPerson.filter((x) => x.date === todayIso).sort((a, b) => a.time.localeCompare(b.time));
  // New weekly check-ins first, then ones already seen in the last 2 weeks, so
  // pressing Seen doesn't make one vanish (same as session check-ins).
  const weeklies = st.weekly
    .filter((w) => !w.seenByTrainer || w.minutesAgo < 14 * 1440)
    .sort((a, b) => Number(a.seenByTrainer) - Number(b.seenByTrainer) || a.minutesAgo - b.minutesAgo);
  const newWeeklies = weeklies.filter((w) => !w.seenByTrainer).length;

  const kpis = [
    { n: openPain.length, label: openPain.length === 1 ? 'Pain report' : 'Pain reports', alert: openPain.length > 0 },
    { n: newCount + newWeeklies, label: 'New check-ins' },
    { n: `${trainedThisWeek}`, of: ` of ${joined.length}`, label: 'Trained this week' },
    { n: quiet.length, label: 'Quiet for 7+ days' },
  ];

  const inPersonCard = inPersonToday.length ? (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="users" size={20} color={c.brandText} />
        <BodyBold style={{ flex: 1 }}>In person today</BodyBold>
        <Small>Tap to see their last week</Small>
      </View>
      <View style={{ flexDirection: size === 'compact' ? 'column' : 'row', flexWrap: 'wrap', gap: 10 }}>
        {inPersonToday.map((x) => {
          const who = st.clients.find((y) => y.id === x.clientId)!;
          return (
            <Pressable
              key={x.id}
              accessibilityRole="button"
              accessibilityLabel={`${who.firstName} is in person today at ${x.time}. Open their last week of training.`}
              onPress={() => router.navigate(`/coach/clients/${who.id}/week`)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: c.brandSoft, flexGrow: 1, flexBasis: size === 'compact' ? undefined : 240, opacity: pressed ? 0.85 : 1 })}
            >
              <Text style={{ fontFamily: fonts.displayHeavy, fontSize: 20, color: c.brandText, fontVariant: ['tabular-nums'], minWidth: 58 }}>{x.time}</Text>
              <View style={{ flex: 1 }}>
                <BodyBold>
                  {who.firstName} {who.lastName}
                </BodyBold>
                <Small>{x.place}</Small>
              </View>
              <Icon name="chev" size={20} color={c.brandText} />
            </Pressable>
          );
        })}
      </View>
    </Card>
  ) : null;

  const weeklyCard = weeklies.length ? (
    <Card>
      <SectionHead title="Weekly check-ins" />
      <Small style={{ marginTop: -10 }}>{newWeeklies ? `${newWeeklies} new · ` : ''}last 2 weeks. Older ones are on each client's page and calendar.</Small>
      <View>
        {weeklies.map((w) => (
          <WeeklyItem key={w.id} w={w} />
        ))}
      </View>
    </Card>
  ) : null;

  const feed = (
    <Card>
      <SectionHead title="Check-ins" />
      <Small style={{ marginTop: -10 }}>New first</Small>
      <View>
        {checkIns.map((l) => (
          <CheckInItem key={l.id} log={l} />
        ))}
      </View>
    </Card>
  );

  const side = (
    <View style={{ gap: 18 }}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {missed.length ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.bad }} /> : null}
          <H3>Missed sessions</H3>
        </View>
        {missed.length === 0 ? <Small>Nobody has missed a planned session this week.</Small> : <Small>From the last 7 days. Worth a WhatsApp to check they're okay.</Small>}
        {missed.slice(0, 8).map((m, n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            onPress={() => router.navigate(`/coach/clients/${m.client.id}/calendar`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}
          >
            <Avatar initials={m.client.initials} size={40} />
            <View style={{ flex: 1 }}>
              <BodyBold>
                {m.client.firstName} {m.client.lastName}
              </BodyBold>
              <Small>
                {m.session.name} · {m.label}
              </Small>
            </View>
            <Icon name="chev" size={20} color={c.muted} />
          </Pressable>
        ))}
      </Card>
      <Card>
        <SectionHead title="Gone quiet" />
        {quiet.length === 0 ? <Small>Everyone has been active this week.</Small> : null}
        {quiet.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar initials={x.initials} size={40} />
            <View style={{ flex: 1 }}>
              <BodyBold>
                {x.firstName} {x.lastName}
              </BodyBold>
              <Small>Last active {x.lastActive.toLowerCase()}</Small>
            </View>
            {nudged.includes(x.id) ? (
              <Tag label="Nudged" tone="ok" icon="check" />
            ) : (
              <Button
                small
                variant="ghost"
                title="Nudge"
                onPress={() => {
                  st.sendMessage(x.id, `Hi ${x.firstName}, just checking in. Fancy a quick session this week? Even 15 minutes counts.`);
                  setNudged([...nudged, x.id]);
                }}
              />
            )}
          </View>
        ))}
      </Card>
      <Card>
        <SectionHead title="Due today" />
        <Small style={{ marginTop: -10 }}>{due.length} sessions planned</Small>
        {due.map((a) => {
          const who = st.clients.find((x) => x.id === a.clientId)!;
          const done = st.logs.some((l) => l.clientId === a.clientId && l.sessionId === a.sessionId && l.dateLabel === 'Today');
          const hurt = st.pain.some((p) => p.clientId === a.clientId && p.status === 'new');
          return (
            <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar initials={who.initials} size={40} />
              <View style={{ flex: 1 }}>
                <BodyBold>
                  {who.firstName} {who.lastName}
                </BodyBold>
                <Small>{session(a.sessionId).name}</Small>
              </View>
              {hurt ? <Tag label="Pain" tone="danger" icon="alert" /> : done ? <Tag label="Done" tone="ok" icon="check" /> : <Tag label="Planned" tone="neutral" />}
            </View>
          );
        })}
      </Card>
      <Card>
        <SectionHead title="Invites" />
        {invites.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar initials={x.initials} size={40} />
            <View style={{ flex: 1 }}>
              <BodyBold>
                {x.firstName} {x.lastName}
              </BodyBold>
              <Small>{x.invite === 'guardian-sent' ? 'Waiting for a parent to accept' : 'Invite sent, not opened yet'}</Small>
            </View>
          </View>
        ))}
        <Button small variant="ghost" title="Resend invites" />
      </Card>
    </View>
  );

  return (
    <Page>
      {size === 'compact' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Mark size={32} />
          <Text style={{ fontFamily: fonts.display, fontSize: 17, color: c.ink, flex: 1 }}>{APP_NAME} Coach</Text>
          <Button small variant="ghost" icon="switch" title="Client app" onPress={() => {
              st.setRole('client');
              router.navigate('/');
            }} />
        </View>
      ) : null}
      <View style={{ flexDirection: size === 'compact' ? 'column' : 'row', alignItems: size === 'compact' ? 'flex-start' : 'flex-end', gap: 12 }}>
        <View style={{ flex: size === 'compact' ? undefined : 1, gap: 4 }}>
          <Eyebrow>{longDate(new Date())}</Eyebrow>
          <Title>{greeting()}, Hogan</Title>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button small variant="ghost" icon="plus" title="Add client" onPress={() => router.navigate('/coach/clients?add=1')} />
          <Button small icon="plus" title="Build a session" onPress={() => router.navigate('/coach/sessions/new')} />
        </View>
      </View>

      {inPersonCard}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {kpis.map((k) => (
          <View
            key={k.label}
            style={{ flexGrow: 1, flexBasis: size === 'compact' ? '45%' : 0, backgroundColor: k.alert ? c.badSoft : c.surface, borderWidth: 1, borderColor: k.alert ? 'transparent' : c.line, borderRadius: 18, padding: 16, gap: 2 }}
          >
            <Text style={{ fontFamily: fonts.displayHeavy, fontSize: 32, color: k.alert ? c.bad : c.ink, fontVariant: ['tabular-nums'] }}>
              {k.n}
              {k.of ? <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: c.muted }}>{k.of}</Text> : null}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {k.alert ? <Icon name="alert" size={16} color={c.bad} /> : null}
              <Small color={k.alert ? c.bad : undefined} style={k.alert ? { fontFamily: fonts.bold } : undefined}>
                {k.label}
              </Small>
            </View>
          </View>
        ))}
      </View>

      {size === 'compact' ? (
        <View style={{ gap: 16 }}>
          {openPain.map((p) => (
            <PainCard key={p.id} report={p} />
          ))}
          {weeklyCard}
          {feed}
          {side}
          {seenPain.map((p) => (
            <PainCard key={p.id} report={p} />
          ))}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.65, gap: 18 }}>
            {openPain.map((p) => (
              <PainCard key={p.id} report={p} />
            ))}
            {weeklyCard}
            {feed}
            {seenPain.map((p) => (
              <PainCard key={p.id} report={p} />
            ))}
          </View>
          <View style={{ flex: 1 }}>{side}</View>
        </View>
      )}
    </Page>
  );
}
