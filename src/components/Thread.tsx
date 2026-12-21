import { friendly } from '../ui/errors';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { ThreadView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { Button, Card, NATIVE_DRIVER, T, tap } from '../ui/kit';
import { Glow, Icon } from '../ui/Icon';
import { colors, fonts, radius, space } from '../ui/theme';

export function QuestionCard({ kicker, text, testID, glowing }: { kicker: string; text: string; testID?: string; glowing?: boolean }) {
  const glow = useRef(new Animated.Value(glowing ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(glow, { toValue: glowing ? 1 : 0, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
  }, [glowing, glow]);
  return (
    <View testID={testID} style={st.qWrap}>
      <Animated.View pointerEvents="none" style={[st.glow, { opacity: glow }]}><Glow width={360} height={260} /></Animated.View>
      <T v="kicker" style={{ marginBottom: space.md }}>{kicker}</T>
      <T v="title" style={st.qText} accessibilityRole="header">{text}</T>
    </View>
  );
}

function FadeIn({ delay = 0, children }: { delay?: number; children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
  }, [a, delay]);
  return <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>;
}

export function AnswerCard({ who, text, testID, heart }: { who: string; text: string; testID?: string; heart?: { on: boolean; onPress: () => void } | null }) {
  return (
    <Card testID={testID} style={st.answer}>
      <View style={st.answerHead}>
        <T v="name" numberOfLines={1} style={{ flex: 1 }}>{who}</T>
        {heart ? (
          <Pressable testID={`${testID}-heart`} accessibilityRole="button" accessibilityLabel={heart.on ? 'Remove heart' : 'Heart this answer'} accessibilityState={{ selected: heart.on }}
            onPress={() => { tap(heart.on ? 'light' : 'success'); heart.onPress(); }} hitSlop={12} style={st.heartBtn}>
            <Icon name={heart.on ? 'heartFill' : 'heart'} color={heart.on ? colors.rose : colors.ink3} size={22} />
          </Pressable>
        ) : null}
      </View>
      <T v="body" style={st.answerText} selectable>{text}</T>
    </Card>
  );
}

/** A partner's answer you can't see yet: soft placeholder lines and a lock. */
export function HiddenAnswer({ who, answered, testID }: { who: string; answered: boolean; testID?: string }) {
  return (
    <Card testID={testID} tone="sunk" style={st.answer}>
      <View style={st.answerHead}>
        <T v="name" numberOfLines={1} style={{ flex: 1, color: colors.ink2 }}>{who}</T>
        <Icon name="lock" color={colors.ink3} size={18} />
      </View>
      <View style={{ gap: 8, marginTop: space.md }}>
        <View style={[st.bar, { width: '92%' }]} />
        <View style={[st.bar, { width: '78%' }]} />
        <View style={[st.bar, { width: '46%' }]} />
      </View>
      <T v="small" style={{ marginTop: space.md }}>{answered ? `${who} answered. Yours unlocks theirs.` : `${who} hasn’t answered yet.`}</T>
    </Card>
  );
}

export function Composer({ onSubmit, testID = 'composer', placeholder = 'Write your answer…' }: { onSubmit: (text: string) => Promise<void>; testID?: string; placeholder?: string }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState(false);
  const len = [...text].length;
  const submit = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try { await onSubmit(text); setText(''); } catch (e) { setError(friendly(e)); } finally { setBusy(false); }
  };
  return (
    <View>
      <View style={[st.inputWrap, focus && { borderColor: colors.ink3 }]}>
        <TextInput
          testID={`${testID}-input`}
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.ink3}
          multiline
          maxLength={LIMITS.answer}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={st.input}
          textAlignVertical="top"
          accessibilityLabel="Your answer"
          maxFontSizeMultiplier={1.5}
        />
        {len > LIMITS.answer - 150 ? <T v="small" style={{ alignSelf: 'flex-end' }}>{LIMITS.answer - len}</T> : null}
      </View>
      {error ? <T v="small" style={{ color: colors.rose, marginTop: space.sm }}>{error}</T> : null}
      <View style={{ marginTop: space.lg }}>
        <Button testID={`${testID}-submit`} title="Lock in my answer" onPress={submit} busy={busy} disabled={!text.trim()} />
      </View>
      <T v="small" style={{ textAlign: 'center', marginTop: space.md }}>Answers stay hidden until you’ve both replied.</T>
    </View>
  );
}

/** Everything under a question: the right mix of composer, hidden and revealed answers. */
export function ThreadBody({
  t, me, partner, onAnswer, onHeart, onNudge, noPartner, testID = 'thread', readOnly,
}: {
  t: ThreadView;
  me: string;
  partner: string | null;
  onAnswer: (text: string) => Promise<void>;
  onHeart: (on: boolean) => void;
  onNudge: () => Promise<void>;
  noPartner?: React.ReactNode;
  testID?: string;
  readOnly?: boolean;
}) {
  const [nudged, setNudged] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState(false);
  const wasRevealed = useRef(t.revealed);
  const justRevealed = t.revealed && !wasRevealed.current;
  useEffect(() => { if (t.revealed && !wasRevealed.current) tap('success'); wasRevealed.current = t.revealed; }, [t.revealed]);

  if (t.revealed && t.mine && t.partner?.text) {
    return (
      <View testID={`${testID}-revealed`} style={{ gap: space.md }}>
        <FadeIn><AnswerCard testID={`${testID}-partner`} who={partner ?? 'Partner'} text={t.partner.text} heart={{ on: t.heartedByMe, onPress: () => onHeart(!t.heartedByMe) }} /></FadeIn>
        <FadeIn delay={justRevealed ? 160 : 60}>
          <AnswerCard testID={`${testID}-mine`} who={`You${t.heartedByPartner ? '' : ''}`} text={t.mine.text} />
          {t.heartedByPartner ? (
            <View style={st.loved}><Icon name="heartFill" color={colors.rose} size={14} /><T v="small" style={{ color: colors.ink2 }}>{partner} loved this</T></View>
          ) : null}
        </FadeIn>
      </View>
    );
  }

  const partnerName = partner ?? 'Your partner';
  return (
    <View style={{ gap: space.md }}>
      {t.mine ? (
        <AnswerCard testID={`${testID}-mine`} who="You" text={t.mine.text} />
      ) : null}
      {t.partner && (t.mine || t.partner.answered) ? <HiddenAnswer testID={`${testID}-hidden`} who={partnerName} answered={t.partner.answered} /> : null}
      {!t.mine && !readOnly ? <Composer testID={`${testID}-composer`} onSubmit={onAnswer} /> : null}
      {t.mine && t.partner && !t.partner.answered ? (
        <Button
          testID={`${testID}-nudge`}
          kind="secondary"
          icon={nudged ? 'check' : 'send'}
          title={nudged || !t.canNudge ? `Nudge sent to ${partnerName}` : `Nudge ${partnerName}`}
          disabled={nudged || !t.canNudge}
          busy={nudgeBusy}
          onPress={async () => {
            setNudgeBusy(true);
            try { await onNudge(); setNudged(true); } catch { setNudged(true); } finally { setNudgeBusy(false); }
          }}
        />
      ) : null}
      {!t.partner ? noPartner : null}
    </View>
  );
}

const st = StyleSheet.create({
  qWrap: { paddingTop: space.xl, paddingBottom: space.xl },
  glow: { position: 'absolute', top: -70, left: -90 },
  qText: { fontSize: 30, lineHeight: 38 },
  answer: { padding: space.xl },
  answerHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  answerText: { marginTop: space.sm, color: colors.ink, fontSize: 17, lineHeight: 26 },
  heartBtn: { padding: 4 },
  bar: { height: 10, borderRadius: 5, backgroundColor: '#E2D9CC' },
  inputWrap: { backgroundColor: colors.raised, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.lg, minHeight: 150 },
  input: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.ink, minHeight: 110, outlineStyle: 'none' } as object,
  loved: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.sm, marginLeft: space.sm },
});
