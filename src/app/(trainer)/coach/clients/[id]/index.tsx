import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { daysLabel, WEEK_DAYS } from '@/components/Assign';
import { CheckInItem, PainCard, WeeklyItem } from '@/components/CoachBits';
import { ConfirmDelete } from '@/components/Confirm';
import { GoalsWeek } from '@/components/Goals';
import { ProgressCard } from '@/components/Progress';
import { Icon } from '@/components/Icon';
import { Avatar, Body, BodyBold, Button, Card, Columns, H3, Page, Small, Tag, Title, Toggle, useLayout, useUI } from '@/components/ui';
import { onDay, useClientData } from '@/data/selectors';
import { useStore } from '@/data/store';
import { fonts, radius, TOUCH } from '@/theme';
import { goBack } from '@/data/nav';

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const st = useStore();
  const { c } = useUI();
  const { size } = useLayout();
  const who = st.clients.find((x) => x.id === id);
  const d = useClientData(id);
  const [msg, setMsg] = useState('');
  const [sent, setSent] = useState(false);
  const [editing, setEditing] = useState(false);
  const [allWeekly, setAllWeekly] = useState(false);
  const [form, setForm] = useState({ goals: '', conditions: '', trainerNotes: '' });
  if (!who) return <Page><Body>Client not found.</Body></Page>;

  const efforts = d.logs.filter((l) => l.checkIn).slice(0, 8).reverse();

  // Placeholders a new client starts with; shown as empty boxes when editing.
  const blank = (v: string) => (!v || v === 'To be agreed.' || v === 'Not recorded yet.' ? '' : v);
  const startEdit = () => {
    setForm({ goals: blank(who.goals), conditions: blank(who.conditions), trainerNotes: who.trainerNotes });
    setEditing(true);
  };
  const box = { minHeight: 76, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.md, padding: 12, fontFamily: fonts.body, fontSize: 16, color: c.ink, backgroundColor: c.surface, textAlignVertical: 'top' } as const;
  const fields: { key: keyof typeof form; label: string; hint: string; placeholder: string }[] = [
    { key: 'goals', label: 'Goals', hint: '', placeholder: 'For example: Lose 5 kg by summer and run a 10k' },
    { key: 'conditions', label: 'Injuries or conditions', hint: '', placeholder: 'For example: Old left knee injury, mild asthma' },
    { key: 'trainerNotes', label: 'Notes only you can see', hint: `${who.firstName} never sees these.`, placeholder: 'Anything you want to remember' },
  ];

  const profile = editing ? (
    <Card>
      <H3>Edit {who.firstName}'s profile</H3>
      {fields.map((f) => (
        <View key={f.key} style={{ gap: 4 }}>
          <BodyBold>{f.label}</BodyBold>
          {f.hint ? <Small>{f.hint}</Small> : null}
          <TextInput
            value={form[f.key]}
            onChangeText={(t) => setForm((x) => ({ ...x, [f.key]: t }))}
            multiline
            placeholder={f.placeholder}
            placeholderTextColor={c.muted}
            accessibilityLabel={f.label}
            style={box}
          />
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button
          small
          icon="check"
          title="Save"
          onPress={() => {
            st.updateProfile(who.id, { goals: form.goals.trim(), conditions: form.conditions.trim(), trainerNotes: form.trainerNotes.trim() });
            setEditing(false);
          }}
        />
        <Button small variant="ghost" title="Cancel" onPress={() => setEditing(false)} />
      </View>
    </Card>
  ) : (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <H3>Profile</H3>
        <Button small variant="ghost" title="Edit" onPress={startEdit} />
      </View>
      {[
        ['Goals', blank(who.goals) || 'Not recorded yet. Tap Edit to add them.'],
        ['Injuries or conditions', blank(who.conditions) || 'None recorded. Tap Edit to add any.'],
        ['Contact', who.contact],
        ['Programme', who.programme],
      ].map(([k, v]) => (
        <View key={k} style={{ gap: 2 }}>
          <Small>{k}</Small>
          <Body>{v}</Body>
        </View>
      ))}
      <View style={{ gap: 2, backgroundColor: c.surface2, padding: 12, borderRadius: radius.md }}>
        <Small>Notes only you can see</Small>
        <Body>{who.trainerNotes || 'None yet.'}</Body>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Toggle label="Easy view" value={who.easyView} onChange={(v) => st.setEasyView(who.id, v)} />
        <Body style={{ flex: 1 }}>Easy view for this client</Body>
      </View>
    </Card>
  );

  const message = (
    <Card>
      <H3>Message {who.firstName}</H3>
      <Small>Shows at the top of their Today screen.</Small>
      <TextInput
        value={msg}
        onChangeText={(t) => {
          setMsg(t);
          setSent(false);
        }}
        multiline
        placeholder="For example: Take it easy on the knee this week"
        placeholderTextColor={c.muted}
        accessibilityLabel={`Message ${who.firstName}`}
        style={{ minHeight: 80, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.md, padding: 12, fontFamily: fonts.body, fontSize: 16, color: c.ink, textAlignVertical: 'top' }}
      />
      <Button
        small
        icon="send"
        title="Send message"
        disabled={!msg.trim()}
        onPress={() => {
          st.sendMessage(who.id, msg.trim());
          setMsg('');
          setSent(true);
        }}
      />
      {sent ? <Tag label={`Sent. ${who.firstName} will see it on their Today screen.`} tone="ok" icon="check" /> : null}
    </Card>
  );

  const byDay = WEEK_DAYS.map((day) => ({ day, list: d.mySessions.filter((x) => onDay(x.assignment, day)) }));

  const sessions = (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <H3>{who.firstName}'s week</H3>
        <Button small icon="cal" title="Plan weeks ahead" onPress={() => router.navigate(`/coach/clients/${who.id}/calendar`)} />
      </View>
      <Small>Use the calendar to put sessions on dates up to 8 weeks or more ahead. Use "Every week on set days" for a session that repeats on the same days.</Small>
      <Button small variant="ghost" icon="plus" title="Every week on set days" onPress={() => router.navigate(`/coach/clients/${who.id}/assign`)} />
      <View style={{ gap: 6 }}>
        {byDay.map(({ day, list }) => (
          <View key={day} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Small style={{ width: 34, fontFamily: fonts.bold }}>{day}</Small>
            <Small style={{ flex: 1, color: list.length ? c.ink : c.muted }}>{list.length ? list.map((x) => x.session.name).join(' + ') : 'Rest'}</Small>
          </View>
        ))}
      </View>
      <H3>Assigned sessions</H3>
      {d.mySessions.map(({ session, assignment }) => (
        <View key={assignment.id} style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <BodyBold>{session.name}</BodyBold>
              <Small>
                {daysLabel(assignment.days)}
              </Small>
            </View>
            {assignment.isNew ? <Tag label="New" tone="warn" /> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${session.name} from ${who.firstName}`} onPress={() => st.unassign(assignment.id)} style={{ minWidth: TOUCH, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" size={20} color={c.muted} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button small variant="ghost" icon="cal" title="Days" onPress={() => router.navigate(`/coach/clients/${who.id}/assign?session=${session.id}`)} />
            <Button small variant="ghost" title={assignment.plan ? `Edit ${who.firstName}'s version` : `Edit for ${who.firstName}`} onPress={() => router.navigate(`/coach/clients/${who.id}/plan/${assignment.id}`)} />
          </View>
        </View>
      ))}
      {d.mySessions.length === 0 ? <Small>Nothing assigned yet.</Small> : null}
    </Card>
  );

  const trend = (
    <Card>
      <H3>Effort over time</H3>
      <Small>From their last {efforts.length} check-ins, out of 10</Small>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 120 }}>
        {efforts.map((l, i) => (
          <View key={l.id} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Small style={{ fontFamily: fonts.bold }}>{l.checkIn!.effort}</Small>
            <View style={{ width: '100%', maxWidth: 34, height: (l.checkIn!.effort / 10) * 90, borderRadius: 6, backgroundColor: c.brand, opacity: i === efforts.length - 1 ? 1 : 0.45 }} />
          </View>
        ))}
        {efforts.length === 0 ? <Small>No check-ins yet.</Small> : null}
      </View>
    </Card>
  );

  const weekly = (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <H3>Weekly check-ins</H3>
        {d.weeklyDue ? <Tag label="Due this week" tone="warn" /> : <Tag label="Up to date" tone="ok" icon="check" />}
      </View>
      <View>
        {(allWeekly ? d.weekly : d.weekly.slice(0, 3)).map((w) => (
          <WeeklyItem key={w.id} w={w} showClient={false} />
        ))}
        {d.weekly.length === 0 ? <Small>No weekly check-ins yet.</Small> : null}
      </View>
      {d.weekly.length > 3 ? (
        <Button small variant="ghost" title={allWeekly ? 'Show the latest 3' : `Show all ${d.weekly.length}`} onPress={() => setAllWeekly(!allWeekly)} />
      ) : null}
      <Small>Every check-in also sits on {who.firstName}'s calendar, on the day it was sent.</Small>
    </Card>
  );

  const history = (
    <Card>
      <H3>Sessions and check-ins</H3>
      <View>
        {d.logs.map((l) => (
          <CheckInItem key={l.id} log={l} showClient={false} />
        ))}
        {d.logs.length === 0 ? <Small>Nothing yet.</Small> : null}
      </View>
      {d.diary.length ? <H3>Diary notes</H3> : null}
      {d.diary.map((e) => (
        <View key={e.id} style={{ gap: 2 }}>
          <Small>{e.dateLabel}</Small>
          <Body>{e.text}</Body>
        </View>
      ))}
    </Card>
  );

  return (
    <Page>
      <Pressable accessibilityRole="button" onPress={() => goBack('/coach/clients')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, alignSelf: 'flex-start' }}>
        <Icon name="back" size={22} color={c.brandText} />
        <BodyBold color={c.brandText}>Clients</BodyBold>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <Avatar initials={who.initials} size={60} />
        <View style={{ flex: 1, minWidth: 180 }}>
          <Title>
            {who.firstName} {who.lastName}
          </Title>
          <Small>
            {who.programme} · Last active {who.lastActive.toLowerCase()}
          </Small>
        </View>
        <Button small icon="cal" title="Calendar" onPress={() => router.navigate(`/coach/clients/${who.id}/calendar`)} />
        <Button small variant="ghost" icon="list" title="Last 7 days" onPress={() => router.navigate(`/coach/clients/${who.id}/week`)} />
        {who.invite !== 'joined' ? <Button small variant="ghost" icon="send" title="Resend invite" /> : null}
      </View>
      {d.pain.map((p) => (
        <PainCard key={p.id} report={p} />
      ))}
      <Columns cols={size === 'compact' ? 1 : 2} gap={18}>
        {profile}
        {message}
        {sessions}
        <GoalsWeek clientId={who.id} />
        {trend}
      </Columns>
      <ProgressCard clientId={who.id} />
      <Columns cols={size === 'wide' ? 2 : 1} gap={18}>
        {weekly}
        {history}
      </Columns>
      <Card>
        <H3>Delete {who.firstName}</H3>
        <Small>For clients who have stopped training with you. This can't be undone.</Small>
        <View style={{ flexDirection: 'row' }}>
          <ConfirmDelete
            title={`Delete ${who.firstName}`}
            confirm={`Yes, delete ${who.firstName}`}
            warning={`This deletes ${who.firstName} ${who.lastName} and everything of theirs: plan, calendar, sessions done, check-ins, diary and progress. They won't be able to sign in to your app any more.`}
            onConfirm={() => {
              router.navigate('/coach/clients');
              st.deleteClient(who.id);
            }}
          />
        </View>
      </Card>
    </Page>
  );
}
