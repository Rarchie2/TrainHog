import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { MobileTopBar, SessionCard } from '@/components/ClientBits';
import { Icon } from '@/components/Icon';
import { Body, Chip, Grid, Page, Small, Title, useLayout, useUI } from '@/components/ui';
import { daysLabel } from '@/components/Assign';
import { useClientData } from '@/data/selectors';
import { isoDate, longDate } from '@/data/sample';
import { useMe, useStore } from '@/data/store';
import { fonts, radius } from '@/theme';

// The client's sessions by the name Hogan gave them, with when each is next on.
export default function Sessions() {
  const me = useMe();
  const st = useStore();
  const d = useClientData(me.id);
  const { c, k } = useUI();
  const { size } = useLayout();
  const [filter, setFilter] = useState<'All' | 'Favourites'>('All');
  const [q, setQ] = useState('');
  const today = isoDate(new Date());
  const next = (sessionId: string) =>
    st.planned
      .filter((p) => p.clientId === me.id && p.sessionId === sessionId && p.date >= today)
      .map((p) => p.date)
      .sort()[0];
  const when = (x: (typeof d.mySessions)[number]) => {
    const n = next(x.session.id);
    if (n) return n === today ? 'Today' : `Next: ${longDate(new Date(n + 'T12:00:00'))}`;
    return x.assignment.days.length ? daysLabel(x.assignment.days) : undefined;
  };
  const shown = d.mySessions
    .filter((x) => (filter === 'All' || x.assignment.favourite) && (!q || x.session.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (next(a.session.id) ?? '9999').localeCompare(next(b.session.id) ?? '9999') || a.session.name.localeCompare(b.session.name));

  return (
    <Page>
      <MobileTopBar initials={me.initials} />
      <View style={{ gap: 4 }}>
        <Title>My sessions</Title>
        <Small>Only the sessions Hogan has set for you</Small>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: radius.pill, paddingHorizontal: 16, minHeight: 50 }}>
        <Icon name="search" size={20} color={c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search sessions"
          placeholderTextColor={c.muted}
          accessibilityLabel="Search sessions"
          style={{ flex: 1, fontFamily: fonts.medium, fontSize: Math.round(17 * k), color: c.ink, minHeight: 48 }}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(['All', 'Favourites'] as const).map((f) => (
          <Chip key={f} label={f} on={filter === f} onPress={() => setFilter(f)} icon={f === 'Favourites' ? 'star' : undefined} />
        ))}
      </ScrollView>
      {shown.length === 0 ? (
        <Body>Nothing matches that. Try another word or tap All.</Body>
      ) : (
        <Grid min={size === 'compact' ? 300 : 380}>
          {shown.map((x) => (
            <SessionCard key={x.assignment.id} session={x.session} assignment={x.assignment} when={when(x)} />
          ))}
        </Grid>
      )}
    </Page>
  );
}
