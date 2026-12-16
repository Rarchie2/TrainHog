import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { MessageCard, MobileTopBar, WeeklyCard, WeeklyPrompt } from '@/components/ClientBits';
import { TodayGoals } from '@/components/Goals';
import { Icon } from '@/components/Icon';
import { ProgressCard } from '@/components/Progress';
import {
  Avatar,
  Body,
  BodyBold,
  Button,
  Card,
  Eyebrow,
  Face,
  FEEL_LABELS,
  H2,
  IconBadge,
  LevelBars,
  Meta,
  Page,
  SectionHead,
  Small,
  Tag,
  Thumb,
  Title,
  useLayout,
  useUI,
} from '@/components/ui';
import { deloadFor, deloadLines, plusWeeks } from '@/data/deload';
import { DAY_NAMES, isoDate, longDate } from '@/data/sample';
import { dayItems, greeting, startOfWeek, useClientData } from '@/data/selectors';
import { useLookups, useMe, useStore } from '@/data/store';
import { WEEKLY_COUNT } from '@/data/weekly';
import { fonts, radius } from '@/theme';

export default function Today() {
  const me = useMe();
  const st = useStore();
  const d = useClientData(me.id);
  return (
    <>
      {me.easyView ? <EasyToday /> : <CleanToday />}
      <WeeklyPrompt visible={d.weeklyPopup} onLater={() => st.dismissWeeklyPrompt(d.weekStart)} />
    </>
  );
}

// Concept A: Clean cards.
function CleanToday() {
  const me = useMe();
  const st = useStore();
  const { size } = useLayout();
  const d = useClientData(me.id);
  const { session, sessionVideo } = useLookups();
  const { c } = useUI();

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
      <View style={{ flex: 1, gap: 4 }}>
        <Eyebrow>{longDate(new Date())}</Eyebrow>
        <Title>
          {greeting()}, {me.firstName}
        </Title>
      </View>
      {size !== 'compact' ? <Avatar initials={me.initials} size={44} /> : null}
    </View>
  );

  const hero = d.planned ? (
    <Card style={{ padding: 10 }} key="hero">
      <View style={{ flexDirection: size === 'compact' ? 'column' : 'row', gap: 16 }}>
        <View style={{ flex: size === 'compact' ? undefined : 1.1 }}>
          <Thumb label={d.planned.session.name} videoUrl={sessionVideo(d.planned.session.id)} />
        </View>
        <View style={{ flex: 1, gap: 12, padding: 8, justifyContent: 'center' }}>
          <Eyebrow color={c.brandText}>{d.today.length > 1 ? `Today's session ${d.today.findIndex((x) => x.session.id === d.planned!.session.id) + 1} of ${d.today.length}` : d.today.length ? "Today's session" : 'Up next'}</Eyebrow>
          <H2>{d.planned.session.name}</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
            <Meta icon="clock" text={`${d.planned.session.minutes} min`} />
            <Meta icon="dumbbell" text={d.planned.session.equipment} />
            <LevelBars level={d.planned.session.level} />
            <Meta text={`${d.planned.session.exercises.length} exercises`} />
          </View>
          {d.doneToday ? (
            <View style={{ gap: 10 }}>
              <Tag label="Done today. Nice work." tone="ok" icon="check" />
              {!d.doneToday.checkIn ? (
                <Button full variant="warn" icon="chat" title="Check in with Hogan" onPress={() => router.navigate(`/checkin/${d.doneToday!.id}`)} />
              ) : null}
            </View>
          ) : (
            <Button full icon="play" title="Start session" onPress={() => router.navigate(`/workout/${d.planned!.session.id}`)} />
          )}
          <Pressable accessibilityRole="button" onPress={() => router.navigate(`/sessions/${d.planned!.session.id}`)} style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.bold, color: c.brandText, fontSize: 15 }}>See what's in it</Text>
          </Pressable>
        </View>
      </View>
    </Card>
  ) : null;

  // More than one session today, e.g. a mobility warm-up and then weights.
  const alsoToday =
    d.today.length > 1 ? (
      <Card key="also">
        <SectionHead title="Today's plan" />
        <Small style={{ marginTop: -8 }}>
          {d.today.filter((x) => x.done).length} of {d.today.length} done. Do them in this order or however suits you.
        </Small>
        {d.today.map((x, n) => (
          <View key={x.planned?.id ?? x.assignment?.id ?? x.session.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: x.done ? c.brand : c.brandSoft }}>
              {x.done ? <Icon name="check" size={16} color={c.brandInk} /> : <Text style={{ fontFamily: fonts.heavy, color: c.brandText }}>{n + 1}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <BodyBold numberOfLines={1}>{x.session.name}</BodyBold>
              <Small>
                {x.session.minutes} min
              </Small>
            </View>
            {x.done ? (
              <Tag label="Done" tone="ok" icon="check" />
            ) : (
              <Button small variant={x.session.id === d.planned?.session.id ? 'primary' : 'ghost'} icon="play" title="Start" onPress={() => router.navigate(`/workout/${x.session.id}`)} />
            )}
          </View>
        ))}
      </Card>
    ) : null;

  const progress = <ProgressCard key="progress" clientId={me.id} audience="client" />;

  const message = d.messages[0] ? <MessageCard key="msg" text={d.messages[0].text} at={d.messages[0].at} /> : null;

  const reminder =
    d.missingCheckIn && d.missingCheckIn.id !== d.doneToday?.id ? (
      <Card tone="warn" key="remind">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Icon name="clock" size={22} color={c.warn} />
          <Body style={{ flex: 1 }}>
            You haven't checked in on {d.missingCheckIn.dateLabel.toLowerCase() === 'yesterday' ? "yesterday's" : `${d.missingCheckIn.dateLabel}'s`}{' '}
            <Text style={{ fontFamily: fonts.bold }}>{session(d.missingCheckIn.sessionId).name}</Text> yet. It takes about 30 seconds.
          </Body>
        </View>
        <Button small variant="warn" title="Check in now" onPress={() => router.navigate(`/checkin/${d.missingCheckIn!.id}`)} />
      </Card>
    ) : null;

  const weekly = d.weeklyDue ? <WeeklyCard key="weekly" /> : null;
  const goals = <TodayGoals key="goals" clientId={me.id} />;

  const deload = deloadFor(me, isoDate(startOfWeek()));
  const nextDeload = deloadFor(me, plusWeeks(isoDate(startOfWeek()), 1));
  const week = (
    <Card key="week">
      <SectionHead title="This week" />
      {deload ? (
        <View style={{ gap: 6, backgroundColor: c.warnSoft, borderRadius: 12, padding: 12 }} accessibilityLabel={`Deload week. ${deloadLines(deload).join('. ')}. ${deload.note ?? ''}`}>
          <Tag label="Deload week" tone="warn" />
          <Body>A lighter week to let your body recover.</Body>
          {deloadLines(deload).map((l) => (
            <View key={l} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="check" size={16} color={c.warn} />
              <Body style={{ flex: 1, fontFamily: fonts.semibold }}>{l}</Body>
            </View>
          ))}
          {deload.note ? <Body>{deload.note}</Body> : null}
        </View>
      ) : nextDeload ? (
        <Tag label="Next week is a deload week: a lighter week to recover" tone="warn" />
      ) : null}
      <Small style={{ marginTop: -8 }}>
        {d.doneThisWeek} of {Math.max(d.plannedThisWeek, d.doneThisWeek)} done
      </Small>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {d.week.map((day) => (
          <View key={day.iso} style={{ alignItems: 'center', gap: 6, flex: 1 }} accessibilityLabel={`${day.label} ${day.date}${day.done ? ', done' : day.planned ? ', planned' : ''}`}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: day.isToday ? c.brandText : c.muted }}>{day.label[0]}</Text>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: day.done ? c.brand : day.planned || day.isToday ? 'transparent' : c.surface2,
                borderWidth: day.done ? 0 : day.isToday ? 3 : day.planned ? 2 : 0,
                borderColor: c.brand,
              }}
            >
              {day.done ? <Icon name="check" size={18} color={c.brandInk} /> : <Text style={{ fontFamily: day.isToday ? fonts.heavy : fonts.semibold, color: c.ink, fontSize: 14 }}>{day.date}</Text>}
              {day.note ? <View style={{ position: 'absolute', bottom: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: c.warn }} /> : null}
            </View>
          </View>
        ))}
      </View>
      {d.week.some((day) => day.items.length) ? (
        <View style={{ gap: 2 }}>
          {d.week
            .filter((day) => day.items.length)
            .map((day) =>
              day.items.map((x, n) => (
                <Pressable
                  key={`${day.iso}-${n}`}
                  accessibilityRole="button"
                  onPress={() => router.navigate(`/sessions/${x.session.id}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderTopWidth: 1, borderTopColor: c.line }}
                >
                  <Text style={{ width: 54, fontFamily: day.isToday ? fonts.heavy : fonts.semibold, color: day.isToday ? c.brandText : c.muted, fontSize: 14 }}>{n === 0 ? `${day.label} ${day.date}` : ''}</Text>
                  <Text style={{ flex: 1, fontFamily: fonts.semibold, color: c.ink, fontSize: 15 }} numberOfLines={1}>
                    {x.session.name}
                  </Text>
                  {x.done ? <Tag label="Done" tone="ok" icon="check" /> : day.isPast ? <Tag label="Missed" tone="neutral" /> : null}
                </Pressable>
              )),
            )}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
        <Legend color={c.brandText} label="Done" filled />
        <Legend color={c.brandText} label="Planned" />
        <Legend color={c.warn} label="Diary note" filled />
      </View>
    </Card>
  );

  // The next few sessions by date and the name Hogan gave them.
  const upcoming = Array.from({ length: 14 }, (_, n) => {
    const day = new Date();
    day.setDate(day.getDate() + n + 1);
    const iso = isoDate(day);
    return dayItems(st, me.id, iso).map((x) => ({ iso, day, session: x.session }));
  })
    .flat()
    .slice(0, 5);
  const cats = upcoming.length ? (
    <Card key="cats">
      <SectionHead title="Coming up" action="All sessions" onAction={() => router.navigate('/sessions')} />
      {upcoming.map((x) => (
        <Pressable key={`${x.iso}-${x.session.id}`} accessibilityRole="button" onPress={() => router.navigate(`/sessions/${x.session.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
          <View style={{ width: 52, alignItems: 'center' }}>
            <Small>{DAY_NAMES[x.day.getDay()]}</Small>
            <BodyBold>{x.day.getDate()}</BodyBold>
          </View>
          <BodyBold style={{ flex: 1 }} numberOfLines={2}>
            {x.session.name}
          </BodyBold>
          <Icon name="chev" size={20} color={c.muted} />
        </Pressable>
      ))}
    </Card>
  ) : null;

  const recent = (
    <Card key="diary">
      <SectionHead title="Recent diary" action="Open diary" onAction={() => router.navigate('/diary')} />
      {d.logs.slice(0, 3).map((l) => (
        <Pressable key={l.id} onPress={() => router.navigate('/diary')} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48 }}>
          {l.checkIn ? <Face feel={l.checkIn.feel} size={34} /> : <IconBadge name="clock" tone="warn" size={34} />}
          <View style={{ flex: 1 }}>
            <BodyBold numberOfLines={1}>{session(l.sessionId).name}</BodyBold>
            <Small>
              {l.dateLabel} · {l.checkIn ? `${FEEL_LABELS[l.checkIn.feel]}, effort ${l.checkIn.effort}/10` : 'Check-in to do'}
            </Small>
          </View>
        </Pressable>
      ))}
    </Card>
  );

  return (
    <Page>
      <MobileTopBar initials={me.initials} />
      {header}
      {size === 'compact' ? (
        <View style={{ gap: 16 }}>
          {message}
          {hero}
          {alsoToday}
          {goals}
          {weekly}
          {reminder}
          {week}
          {progress}
          {cats}
          {recent}
        </View>
      ) : size === 'medium' ? (
        <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.45, gap: 18 }}>
            {hero}
            {alsoToday}
            {progress}
            {cats}
          </View>
          <View style={{ flex: 1, gap: 18 }}>
            {message}
            {goals}
            {weekly}
            {reminder}
            {week}
            {recent}
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.5, gap: 20 }}>
            {hero}
            {alsoToday}
            {progress}
            {cats}
          </View>
          <View style={{ flex: 1, gap: 20 }}>
            {message}
            {goals}
            {weekly}
            {reminder}
          </View>
          <View style={{ flex: 1, gap: 20 }}>
            {week}
            {recent}
          </View>
        </View>
      )}
    </Page>
  );
}

function Legend({ color, label, filled }: { color: string; label: string; filled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: filled ? color : 'transparent', borderWidth: filled ? 0 : 2, borderColor: color }} />
      <Small>{label}</Small>
    </View>
  );
}

// Easy view: one big button per job, larger text, labels on everything.
function EasyToday() {
  const me = useMe();
  const { size } = useLayout();
  const d = useClientData(me.id);
  const { c, k } = useUI();
  const todo = d.today.filter((x) => !x.done).map((x) => x.session);
  const list = todo.length ? todo : d.planned ? [d.planned.session] : [];

  const big = list.length ? <View style={{ gap: 12 }}>{list.map((t, n) => (
    <Pressable
      key={t.id}
      accessibilityRole="button"
      accessibilityLabel={`Start ${n ? 'next' : "today's"} session, ${t.name}`}
      onPress={() => router.navigate(`/workout/${t.id}`)}
      style={({ pressed }) => ({ backgroundColor: c.brand, borderRadius: radius.lg, padding: 22, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 130, opacity: pressed ? 0.9 : 1 })}
    >
      <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={32} color={c.brandInk} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: fonts.display, color: c.brandInk, fontSize: Math.round(24 * k) }}>{n ? 'Then this session' : "Start today's session"}</Text>
        <Text style={{ fontFamily: fonts.medium, color: c.brandInk, fontSize: Math.round(16 * k), opacity: 0.92 }}>
          {t.name} · {t.minutes} minutes · You need {t.equipment.toLowerCase()}
        </Text>
      </View>
      <Icon name="chev" size={28} color={c.brandInk} />
    </Pressable>
  ))}</View> : null;

  const msg = d.messages[0] ? (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials="H" size={44} />
        <View>
          <BodyBold>Message from Hogan</BodyBold>
          <Small>{d.messages[0].at}</Small>
        </View>
      </View>
      <Body>{d.messages[0].text}</Body>
      <Button small variant="ghost" icon="speaker" title="Read it to me" />
    </Card>
  ) : null;

  const btns = [
    { icon: 'grid' as const, title: 'My sessions', sub: `${d.mySessions.length} sessions from Hogan`, href: '/sessions' },
    { icon: 'book' as const, title: 'My diary', sub: `${d.doneThisWeek} sessions this week`, href: '/diary' },
    { icon: 'chat' as const, title: 'Tell Hogan how I feel', sub: 'Including any pain', href: d.logs[0] ? `/checkin/${d.logs[0].id}` : '/diary' },
    ...(d.weeklyDue ? [{ icon: 'cal' as const, title: 'Weekly check-in', sub: `${WEEKLY_COUNT} questions`, href: '/weekly' }] : []),
  ];

  return (
    <Page>
      <MobileTopBar initials={me.initials} />
      <View style={{ gap: 6 }}>
        <Tag label="Easy view is on" icon="check" />
        <Title>
          {greeting()}, {me.firstName}
        </Title>
        <Small>{longDate(new Date())}</Small>
      </View>
      <View style={{ flexDirection: size === 'compact' ? 'column' : 'row', gap: 18 }}>
        <View style={{ flex: size === 'compact' ? undefined : 1.2 }}>{big}</View>
        <View style={{ flex: size === 'compact' ? undefined : 1 }}>{msg}</View>
      </View>
      <TodayGoals clientId={me.id} />
      <View style={{ flexDirection: size === 'compact' ? 'column' : 'row', gap: 14 }}>
        {btns.map((b) => (
          <Pressable
            key={b.title}
            accessibilityRole="button"
            onPress={() => router.navigate(b.href as never)}
            style={({ pressed }) => ({ flex: size === 'compact' ? undefined : 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, minHeight: 84, borderRadius: radius.lg, borderWidth: 2, borderColor: c.line, backgroundColor: c.surface, opacity: pressed ? 0.85 : 1 })}
          >
            <IconBadge name={b.icon} size={52} />
            <View style={{ flex: 1 }}>
              <BodyBold>{b.title}</BodyBold>
              <Small>{b.sub}</Small>
            </View>
            <Icon name="chev" size={26} color={c.muted} />
          </Pressable>
        ))}
      </View>
    </Page>
  );
}
