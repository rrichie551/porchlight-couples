import { friendly } from '../ui/errors';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ApiError, type ThreadView } from '../../shared/types';
import { FREE_PER_PACK, pack, question } from '../../shared/library';
import { packThreadKey, parseKey } from '../../shared/core';
import { useApp } from '../state/AppContext';
import { QuestionCard, ThreadBody } from '../components/Thread';
import { InviteCard } from '../components/Invite';
import { Card, IconButton, Screen, T, TopBar } from '../ui/kit';
import { Icon, PackMark } from '../ui/Icon';
import { colors, fonts, packTones, space } from '../ui/theme';
import { formatDay } from '../ui/format';

export function PackScreen({ id }: { id: string }) {
  const { back, navigate, api, version, plus, openPaywall } = useApp();
  const p = pack(id);
  const [threads, setThreads] = useState<ThreadView[]>([]);
  useEffect(() => { api.pack(id).then(setThreads).catch(() => {}); }, [api, id, version]);
  if (!p) return null;
  const status = (qid: string) => threads.find((t) => t.questionId === qid);
  return (
    <Screen testID="pack">
      <TopBar left={<IconButton testID="pack-back" name="back" label="Back" onPress={back} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.sm }}>
        <PackMark tone={packTones[p.id] ?? [colors.amber, colors.amberSoft]} letter={p.title[0]} size={56} />
        <View style={{ flex: 1 }}>
          <T v="title">{p.title}</T>
        </View>
      </View>
      <T v="body" style={{ marginTop: space.md }}>{p.blurb}</T>
      <View style={{ marginTop: space.xl }}>
        {p.questions.map((q, i) => {
          const locked = !plus && i >= FREE_PER_PACK && !status(q.id);
          const t = status(q.id);
          const label = t?.revealed ? 'Answered together' : t?.mine ? 'Waiting on your partner' : t?.partner?.answered ? 'Your partner answered' : locked ? null : i < FREE_PER_PACK && !plus ? 'Free to try' : null;
          return (
            <Pressable key={q.id} testID={`pq-${q.id}`} accessibilityRole="button" accessibilityLabel={locked ? `${q.text}, locked` : q.text}
              onPress={() => (locked ? openPaywall(`pack_${p.id}`) : navigate({ name: 'thread', key: packThreadKey(p.id, q.id) }))}
              style={({ pressed }) => [st.q, pressed && { opacity: 0.6 }]}>
              <T style={st.qNum}>{String(i + 1).padStart(2, '0')}</T>
              <View style={{ flex: 1 }}>
                <T v="label" style={[st.qText, locked && { color: colors.ink3 }]}>{q.text}</T>
                {label ? <T v="small" style={{ marginTop: 4, color: t?.revealed ? colors.sage : t ? colors.amberDeep : colors.ink3 }}>{label}</T> : null}
              </View>
              {locked ? <Icon name="lock" size={17} color={colors.ink3} /> : t?.revealed ? <Icon name="check" size={18} color={colors.sage} /> : <Icon name="chevron" size={17} color={colors.ink3} />}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

export function ThreadScreen({ threadKey }: { threadKey: string }) {
  const { back, api, state, refresh, openPaywall, replace } = useApp();
  const [t, setT] = useState<ThreadView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.thread(threadKey).then(setT).catch((e) => {
      if (e instanceof ApiError && e.code === 'plus_required') { back(); openPaywall('thread'); } else setError(friendly(e));
    });
  }, [api, threadKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep a waiting thread fresh while it's open.
  useEffect(() => {
    if (!t || t.revealed || !t.mine) return;
    const timer = setInterval(() => api.thread(threadKey).then(setT).catch(() => {}), 4000);
    return () => clearInterval(timer);
  }, [t, api, threadKey]);
  let kicker = '';
  try {
    const p = parseKey(threadKey);
    kicker = p.type === 'day' ? formatDay(p.day) : pack(p.packId)?.title ?? '';
  } catch { /* unknown key */ }
  return (
    <Screen testID="thread-screen">
      <TopBar left={<IconButton testID="thread-back" name="back" label="Back" onPress={back} />} />
      {error ? <Card tone="sunk"><T v="body">{error}</T></Card> : null}
      {t && state ? (
        <>
          <QuestionCard kicker={kicker} text={t.text || question(t.questionId)?.text || ''} glowing={t.revealed} testID="thread-question" />
          <ThreadBody
            testID="thread"
            t={t}
            me={state.me.name}
            partner={state.partner?.name ?? null}
            onAnswer={async (text) => {
              try { setT(await api.answer(t.key, text)); refresh(); } catch (e) {
                if (e instanceof ApiError && e.code === 'too_soon') { replace({ name: 'home', tab: 'today' }); }
                throw e;
              }
            }}
            onHeart={async (on) => { setT({ ...t, heartedByMe: on }); setT(await api.heart(t.key, on)); }}
            onNudge={async () => { setT(await api.nudge(t.key)); }}
            noPartner={<InviteCard compact />}
            readOnly={!!t.day && t.day !== state.today.day}
          />
          {t.day && t.day !== state.today.day && !t.mine ? <T v="small" style={{ marginTop: space.lg, textAlign: 'center' }}>Past days can’t be answered, but you can read what’s here.</T> : null}
        </>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  q: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, minHeight: 64 },
  qNum: { fontFamily: fonts.display, fontSize: 15, color: colors.ink3, width: 24 },
  qText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
});
