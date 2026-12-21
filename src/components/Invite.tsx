import { friendly } from '../ui/errors';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Share, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useApp } from '../state/AppContext';
import { links } from '../config/links';
import { Button, Card, Link, T } from '../ui/kit';
import { colors, fonts, space } from '../ui/theme';

export function useInviteCode() {
  const { state, api } = useApp();
  const [code, setCode] = useState<string | null>(state?.inviteCode ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (code || !state || state.partner) return;
    api.invite().then(setCode).catch((e) => setError(friendly(e)));
  }, [api, code, state]);
  return { code, error };
}

export function shareInvite(code: string, name: string) {
  const message = `I’d love for us to try Porchlight. One question a day, just for the two of us. Join me with my code ${code}\n${links.invite(code)}`;
  if (Platform.OS === 'web') return Clipboard.setStringAsync(message);
  return Share.share({ message }).catch(() => {});
}

export function CodeLetters({ code, testID }: { code: string; testID?: string }) {
  return (
    <View testID={testID} accessible accessibilityLabel={`Invite code ${code.split('').join(' ')}`} style={st.letters}>
      {code.split('').map((c, i) => (
        <View key={i} style={st.letter}><T style={st.letterText}>{c}</T></View>
      ))}
    </View>
  );
}

/** Your code, with share and copy. Used in onboarding and on Today until your partner joins. */
export function InviteCard({ compact, testID = 'invite-card' }: { compact?: boolean; testID?: string }) {
  const { state, navigate } = useApp();
  const { code, error } = useInviteCode();
  const [copied, setCopied] = useState(false);
  return (
    <Card testID={testID} style={{ alignItems: 'stretch' }}>
      {compact ? (
        <>
          <T v="heading">Bring your partner in</T>
          <T v="body" style={{ marginTop: space.xs }}>Their answer shows up here once they join with your code.</T>
        </>
      ) : null}
      <View style={{ marginTop: compact ? space.lg : 0, alignItems: 'center', minHeight: 64, justifyContent: 'center' }}>
        {code ? <CodeLetters code={code} testID="invite-code" /> : error ? <T v="small" style={{ color: colors.rose }}>{error}</T> : <ActivityIndicator color={colors.ink3} />}
      </View>
      <View style={{ marginTop: space.lg, gap: space.sm }}>
        <Button testID="invite-share" title="Send invite" icon="share" disabled={!code} onPress={() => code && shareInvite(code, state?.me.name ?? '')} />
        <Button testID="invite-copy" kind="secondary" icon={copied ? 'check' : 'copy'} title={copied ? 'Copied' : 'Copy code'} disabled={!code}
          onPress={async () => { if (!code) return; await Clipboard.setStringAsync(code); setCopied(true); setTimeout(() => setCopied(false), 1800); }} />
      </View>
      {compact ? <Link testID="invite-have-code" title="I have a code from my partner" onPress={() => navigate({ name: 'join' })} /> : null}
    </Card>
  );
}

const st = StyleSheet.create({
  letters: { flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'nowrap' },
  letter: { width: 42, height: 56, borderRadius: 12, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.ink },
});
