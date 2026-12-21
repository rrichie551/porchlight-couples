import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { HistoryPage, PackProgress, ThreadView } from '../../shared/types';
import { FREE_PER_PACK, PACK_QUESTION_COUNT, PACKS } from '../../shared/library';
import { useApp, type Tab } from '../state/AppContext';
import { QuestionCard, ThreadBody } from '../components/Thread';
import { InviteCard } from '../components/Invite';
import { Button, Card, IconButton, Pill, Screen, T, tap } from '../ui/kit';
import { Icon, PackMark, type IconName } from '../ui/Icon';
import { colors, fonts, MAX_CONTENT, packTones, space } from '../ui/theme';
import { formatDay, untilNext } from '../ui/format';

function TabBar({ tab }: { tab: Tab }) {
  const { setTab } = useApp();
  const insets = useSafeAreaInsets();
  const items: [Tab, string, IconName][] = [['today', 'Today', 'sun'], ['together', 'Together', 'pair'], ['explore', 'Explore', 'cards']];
  return (
    <View style={[st.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={st.tabInner}>
        {items.map(([id, label, icon]) => {
          const on = id === tab;
          return (
            <Pressable key={id} testID={`tab-${id}`} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }}
              onPress={() => { tap(); setTab(id); }} style={st.tab}>
              <Icon name={icon} color={on ? colors.ink : colors.ink3} size={22} strokeWidth={on ? 1.9 : 1.6} />
              <T style={[st.tabLabel, { color: on ? colors.ink : colors.ink3 }]}>{label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function Home({ tab }: { tab: Tab }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ flex: 1 }}>
        {tab === 'today' ? <Today /> : tab === 'together' ? <Together /> : <Explore />}
      </View>
      <TabBar tab={tab} />
    </View>
  );
}

function Header({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <View style={st.header}>
      <View style={{ flex: 1 }}>
        <T v="heading" numberOfLines={1}>{title}</T>
        {sub ? <T v="small" numberOfLines={1} style={{ marginTop: 2 }}>{sub}</T> : null}
      </View>
      {right}
    </View>
  );
}

// ---------------- Today ----------------

function Today() {
  const { state, answer, api, refresh, navigate, prefs, enableNotifications, openPaywall, plus, markFirstRevealSeen, setTab } = useApp();
  const [t, setT] = useState<ThreadView | null>(state?.today ?? null);
  useEffect(() => { if (state) setT(state.today); }, [state]);
  if (!state || !t) return null;
  const partner = state.partner?.name ?? null;
  const showNotifyAsk = !!t.mine && !prefs.askedNotifications;
  const showPlusNudge = t.revealed && !plus;
  return (
    <Screen testID="today">
      <Header
        title={partner ? `${state.me.name} & ${partner}` : state.me.name}
        sub={partner ? (state.daysTogether > 0 ? `${state.daysTogether} ${state.daysTogether === 1 ? 'day' : 'days'} answered together` : 'Your first question together') : 'Waiting for your partner'}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            {state.streak > 0 ? <Pill testID="streak" icon="spark" text={`${state.streak}`} /> : null}
            <IconButton testID="open-settings" name="gear" label="Settings" onPress={() => navigate({ name: 'settings' })} />
          </View>
        }
      />
      <QuestionCard testID="today-question" kicker={t.revealed ? 'Today · revealed' : `Today · ${formatDay(t.day!, true)}`} text={t.text} glowing={t.revealed} />
      <ThreadBody
        testID="today"
        t={t}
        me={state.me.name}
        partner={partner}
        onAnswer={async (text) => { setT(await answer(t.key, text)); }}
        onHeart={async (on) => { setT({ ...t, heartedByMe: on }); try { setT(await api.heart(t.key, on)); } catch { refresh(); } }}
        onNudge={async () => { setT(await api.nudge(t.key)); }}
        noPartner={<InviteCard compact />}
      />
      {showNotifyAsk ? (
        <Card tone="sunk" testID="notify-ask" style={{ marginTop: space.lg, flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <Icon name="bell" color={colors.ink2} />
          <View style={{ flex: 1 }}>
            <T v="label">Know when {partner ?? 'they'} answer{partner ? 's' : ''}</T>
            <T v="small" style={{ marginTop: 2 }}>One quiet note, plus a daily reminder at 8 PM.</T>
          </View>
          <Button testID="notify-on" compact kind="primary" title="Turn on" onPress={() => enableNotifications()} />
        </Card>
      ) : null}
      {t.revealed ? (
        <View style={{ marginTop: space.xl, gap: space.lg }}>
          <T v="small" style={{ textAlign: 'center' }} testID="next-question">Your next question arrives in {untilNext(state.nextQuestionInMs)}.</T>
          {showPlusNudge ? (
            <Card testID="after-reveal" style={{ gap: space.md }}>
              <T v="heading">Not ready to stop talking?</T>
              <T v="body">Open a pack tonight: {PACK_QUESTION_COUNT} more questions, from date night to the future you’re planning.</T>
              <Button testID="after-reveal-explore" title="Browse question packs" onPress={() => { markFirstRevealSeen(); setTab('explore'); }} />
              <Button testID="after-reveal-plus" kind="ghost" title="What’s in Porchlight Plus" onPress={() => { markFirstRevealSeen(); openPaywall('after_reveal'); }} />
            </Card>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

// ---------------- Together ----------------

function Stat({ n, label, testID }: { n: number; label: string; testID?: string }) {
  return (
    <View style={st.stat} testID={testID}>
      <T style={st.statN}>{n}</T>
      <T v="small" numberOfLines={2} style={{ textAlign: 'center' }}>{label}</T>
    </View>
  );
}

function HistoryItem({ t, partner, onPress }: { t: ThreadView; partner: string | null; onPress: () => void }) {
  return (
    <Pressable testID={`history-${t.day}`} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.histItem, pressed && { opacity: 0.7 }]}>
      <T v="kicker">{formatDay(t.day!)}</T>
      <T v="label" style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 25, marginTop: space.xs }}>{t.text}</T>
      {t.revealed ? (
        <View style={{ marginTop: space.sm, gap: 4 }}>
          <T v="body" numberOfLines={2}><T v="body" style={{ fontFamily: fonts.displayItalic, color: colors.ink }}>{partner}: </T>{t.partner?.text}</T>
          <T v="body" numberOfLines={2}><T v="body" style={{ fontFamily: fonts.displayItalic, color: colors.ink }}>You: </T>{t.mine?.text}</T>
        </View>
      ) : (
        <T v="small" style={{ marginTop: space.sm }}>{t.mine ? `Only you answered this one.` : `Only ${partner ?? 'your partner'} answered this one.`}</T>
      )}
    </Pressable>
  );
}

function Together() {
  const { state, api, version, navigate, openPaywall } = useApp();
  const [page, setPage] = useState<HistoryPage | null>(null);
  useEffect(() => { api.history().then(setPage).catch(() => setPage({ items: [], lockedCount: 0 })); }, [api, version]);
  if (!state) return null;
  const partner = state.partner?.name ?? null;
  return (
    <Screen testID="together">
      <Header title="Together" sub={partner ? `${state.me.name} & ${partner}` : undefined} />
      <View style={st.stats}>
        <Stat testID="stat-streak" n={state.streak} label="day streak" />
        <View style={st.statRule} />
        <Stat n={state.bestStreak} label="best streak" />
        <View style={st.statRule} />
        <Stat n={state.daysTogether} label="days together" />
      </View>
      {!page ? null : page.items.length === 0 ? (
        <Card tone="sunk" testID="history-empty" style={{ marginTop: space.xl, alignItems: 'center', paddingVertical: space.xxl }}>
          <Icon name="calendar" color={colors.ink3} size={28} />
          <T v="heading" style={{ marginTop: space.md, textAlign: 'center' }}>Your story starts here</T>
          <T v="body" style={{ marginTop: space.xs, textAlign: 'center' }}>Every question you answer lands here, so you can look back on it together.</T>
        </Card>
      ) : (
        <View style={{ marginTop: space.xl }} testID="history-list">
          {page.items.map((t) => <HistoryItem key={t.key} t={t} partner={partner} onPress={() => navigate({ name: 'thread', key: t.key })} />)}
        </View>
      )}
      {page && page.lockedCount > 0 ? (
        <Card testID="history-locked" style={{ marginTop: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <Icon name="lock" color={colors.amberDeep} size={18} />
            <T v="label">{page.lockedCount} earlier {page.lockedCount === 1 ? 'day' : 'days'} saved</T>
          </View>
          <T v="body">Everything you’ve answered is kept. Plus lets you both read back through all of it.</T>
          <Button testID="history-unlock" title="See your whole story" onPress={() => openPaywall('history')} />
        </Card>
      ) : null}
    </Screen>
  );
}

// ---------------- Explore ----------------

function Explore() {
  const { api, version, navigate, plus, openPaywall } = useApp();
  const [progress, setProgress] = useState<PackProgress[]>([]);
  useEffect(() => { api.packs().then(setProgress).catch(() => {}); }, [api, version]);
  const count = useCallback((id: string) => progress.find((p) => p.packId === id)?.revealed.length ?? 0, [progress]);
  return (
    <Screen testID="explore">
      <Header title="Explore" sub="When one question isn’t enough" right={plus ? <Pill testID="plus-badge" icon="spark" text="Plus" /> : (
        <Pressable testID="explore-plus" accessibilityRole="button" onPress={() => openPaywall('explore_header')} hitSlop={8}>
          <Pill icon="spark" text="Get Plus" />
        </Pressable>
      )} />
      <View style={st.packGrid}>
        {PACKS.map((p) => {
          const done = count(p.id);
          return (
            <Pressable key={p.id} testID={`pack-${p.id}`} accessibilityRole="button" accessibilityLabel={p.title} onPress={() => navigate({ name: 'pack', id: p.id })}
              style={({ pressed }) => [st.packCard, pressed && { transform: [{ scale: 0.985 }] }]}>
              <PackMark tone={packTones[p.id] ?? [colors.amber, colors.amberSoft]} letter={p.title[0]} />
              <View style={{ flex: 1 }}>
                <T v="label" style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 24 }}>{p.title}</T>
                <T v="small" numberOfLines={2} style={{ marginTop: 2 }}>{p.blurb}</T>
                <T v="small" style={{ marginTop: space.sm, color: colors.ink2, fontFamily: fonts.medium }}>
                  {done > 0 ? `${done} of ${p.questions.length} answered together` : plus ? `${p.questions.length} questions` : `${FREE_PER_PACK} free · ${p.questions.length} questions`}
                </T>
              </View>
              <Icon name="chevron" color={colors.ink3} size={18} />
            </Pressable>
          );
        })}
      </View>
      {!plus ? (
        <Card tone="amber" style={{ marginTop: space.xl, gap: space.sm }}>
          <T v="heading">One plan covers you both</T>
          <T v="body" style={{ color: colors.ink2 }}>When one of you gets Plus, every pack opens for both of you.</T>
          <View style={{ marginTop: space.sm }}><Button testID="explore-cta" title="Try Plus free for 7 days" onPress={() => openPaywall('explore_footer')} /></View>
        </Card>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.lg, minHeight: 64 },
  tabBar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, backgroundColor: colors.paper, paddingTop: 8 },
  tabInner: { flexDirection: 'row', maxWidth: MAX_CONTENT, width: '100%', alignSelf: 'center' },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4, minHeight: 48 },
  tabLabel: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 15 },
  stats: { flexDirection: 'row', marginTop: space.xl, backgroundColor: colors.raised, borderRadius: 24, paddingVertical: space.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: space.xs },
  statN: { fontFamily: fonts.display, fontSize: 38, lineHeight: 44, color: colors.ink },
  statRule: { width: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: space.sm },
  histItem: { paddingVertical: space.xl, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  packGrid: { marginTop: space.xl, gap: space.md },
  packCard: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, backgroundColor: colors.raised, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
});
