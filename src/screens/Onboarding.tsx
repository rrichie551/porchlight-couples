import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useApp } from '../state/AppContext';
import { CodeLetters, InviteCard } from '../components/Invite';
import { Button, IconButton, Link, Screen, T, TopBar } from '../ui/kit';
import { Glow, Logo } from '../ui/Icon';
import { colors, fonts, radius, space } from '../ui/theme';
import { normalizeCode } from '../../shared/core';

export function Welcome() {
  const { navigate } = useApp();
  const narrow = useWindowDimensions().width < 370;
  return (
    <Screen testID="welcome" footer={
      <View style={{ gap: space.xs }}>
        <Button testID="welcome-start" title="Get started" onPress={() => navigate({ name: 'name' })} />
        <Link testID="welcome-join" title="I have an invite code" onPress={() => navigate({ name: 'name', then: 'join' })} />
      </View>
    }>
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: space.xl }}>
      <View style={st.hero}>
        <View style={st.glow} pointerEvents="none"><Glow width={420} height={360} opacity={0.6} /></View>
        <View style={{ zIndex: 1 }}><Logo size={92} glow={false} /></View>
      </View>
      <T v="display" style={[st.center, narrow && { fontSize: 30, lineHeight: 36 }]}>One question a day, for the two of you.</T>
      <T v="body" style={[st.center, { marginTop: space.lg }]}>Answer on your own. Your partner’s answer opens once you’ve both replied.</T>
      <View style={st.steps}>
        {[
          ['1', 'A new question every morning'],
          ['2', 'Two minutes to answer, in your own words'],
          ['3', 'See each other’s answers together'],
        ].map(([n, t]) => (
          <View key={n} style={st.step}>
            <View style={st.stepNum}><T v="small" style={{ color: colors.ink, fontFamily: fonts.semibold }}>{n}</T></View>
            <T v="label" style={{ flex: 1, color: colors.ink2, fontFamily: fonts.body }}>{t}</T>
          </View>
        ))}
      </View>
      </View>
    </Screen>
  );
}

export function NameStep({ then }: { then?: 'join' }) {
  const { signup, replace, back } = useApp();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await signup(name);
      replace(then === 'join' ? { name: 'join' } : { name: 'invite' });
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen testID="name-step" footer={<Button testID="name-continue" title="Continue" onPress={go} busy={busy} disabled={!name.trim()} />}>
        <TopBar left={<IconButton name="back" label="Back" onPress={back} />} />
        <T v="kicker" style={{ marginTop: space.lg }}>Step 1 of 2</T>
        <T v="title" style={{ marginTop: space.sm }}>What should your partner call you?</T>
        <TextInput
          testID="name-input"
          value={name}
          onChangeText={setName}
          autoFocus
          placeholder="Your first name"
          placeholderTextColor={colors.ink3}
          style={st.nameInput}
          maxLength={30}
          returnKeyType="done"
          onSubmitEditing={go}
          autoCapitalize="words"
          autoComplete="given-name"
          accessibilityLabel="Your first name"
          maxFontSizeMultiplier={1.4}
        />
        {error ? <T v="small" style={{ color: colors.rose, marginTop: space.sm }}>{error}</T> : null}
        <T v="small" style={{ marginTop: space.lg }}>No email or password. Your name only shows to your partner.</T>
      </Screen>
    </KeyboardAvoidingView>
  );
}

export function InviteStep() {
  const { replace } = useApp();
  return (
    <Screen testID="invite-step" footer={<Link testID="invite-skip" title="Answer today’s question first" onPress={() => replace({ name: 'home', tab: 'today' })} />}>
      <T v="kicker" style={{ marginTop: space.xxl }}>Step 2 of 2</T>
      <T v="title" style={{ marginTop: space.sm }}>Invite your partner</T>
      <T v="body" style={{ marginTop: space.sm, marginBottom: space.xl }}>Send them your code. When they join, your porchlight turns on and you’ll answer the same question every day.</T>
      <InviteCard />
      <View style={{ marginTop: space.lg }}>
        <Link testID="invite-have-code" title="My partner already sent me a code" onPress={() => replace({ name: 'join' })} />
      </View>
    </Screen>
  );
}

export function JoinScreen() {
  const { join, replace, back, state } = useApp();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = normalizeCode(code).slice(0, 6);
  const go = async () => {
    if (clean.length !== 6) return;
    setBusy(true);
    setError(null);
    try { await join(clean); replace({ name: 'home', tab: 'today' }); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const canGoBack = !!state; // signed up already
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen testID="join" footer={
        <View style={{ gap: space.xs }}>
          <Button testID="join-submit" title="Join" onPress={go} busy={busy} disabled={clean.length !== 6} />
          <Link title="I don’t have a code yet" onPress={() => replace({ name: 'invite' })} />
        </View>
      }>
        <TopBar left={canGoBack ? <IconButton name="back" label="Back" onPress={() => { back(); }} /> : undefined} />
        <T v="title" style={{ marginTop: space.lg }}>Enter your partner’s code</T>
        <T v="body" style={{ marginTop: space.sm }}>It’s six letters. Find it in their Porchlight app.</T>
        <View style={{ marginTop: space.xl }}>
          <CodeLetters code={(clean + '······').slice(0, 6)} />
          <TextInput
            testID="join-input"
            value={clean}
            onChangeText={(v) => setCode(normalizeCode(v).slice(0, 6))}
            autoFocus
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={6}
            caretHidden
            style={st.overlayInput}
            onSubmitEditing={go}
            accessibilityLabel="Partner’s code"
          />
        </View>
        {error ? <T testID="join-error" v="small" style={{ color: colors.rose, marginTop: space.md, textAlign: 'center' }}>{error}</T> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', height: 200 },
  glow: { position: 'absolute' },
  center: { textAlign: 'center' },
  steps: { marginTop: space.xxl, gap: space.md, alignSelf: 'center', width: '100%', maxWidth: 360 },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepNum: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
  nameInput: { marginTop: space.xl, fontFamily: fonts.display, fontSize: 30, color: colors.ink, paddingVertical: space.md, borderBottomWidth: 1.5, borderBottomColor: colors.ink, outlineStyle: 'none' } as object,
  overlayInput: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, color: 'transparent', backgroundColor: 'transparent', fontSize: 1, outlineStyle: 'none' } as object,
});
