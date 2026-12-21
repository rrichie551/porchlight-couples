import React, { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { PACK_QUESTION_COUNT, PACKS } from '../../shared/library';
import { useApp } from '../state/AppContext';
import { links } from '../config/links';
import { perWeek, type Plan } from '../purchases';
import { trialReminder } from '../platform/trial';
import { Button, IconButton, Link, Screen, T, TopBar, tap } from '../ui/kit';
import { Glow, Icon, Logo, type IconName } from '../ui/Icon';
import { colors, fonts, radius, space } from '../ui/theme';

const storeName = () => (Platform.OS === 'android' || (globalThis as { __storeOS?: string }).__storeOS === 'android' ? 'Google Play' : 'App Store');

const NAMES: Record<Plan['kind'], string> = { annual: 'Yearly', weekly: 'Weekly', lifetime: 'Lifetime' };

function planLine(p: Plan) {
  if (p.kind === 'annual') return p.trialDays ? `${p.trialDays} days free, then ${p.price} a year` : `${p.price} a year`;
  if (p.kind === 'weekly') return `${p.price} a week`;
  return `${p.price} once, yours to keep`;
}

function finePrint(p: Plan) {
  const store = storeName();
  if (p.kind === 'lifetime') return `One payment of ${p.price}. No subscription.`;
  const per = p.kind === 'annual' ? 'year' : 'week';
  const start = p.trialDays ? `Free for ${p.trialDays} days, then ${p.price} per ${per}. ` : `${p.price} per ${per}. `;
  return `${start}Renews automatically until you cancel. Cancel anytime in ${store} settings at least 24 hours before ${p.trialDays ? 'the trial ends' : 'it renews'}.`;
}

export default function Paywall(_props: { source: string }) {
  const { back, plans, purchase, restore, plus, state } = useApp();
  const [kind, setKind] = useState<Plan['kind']>('annual');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const selected = useMemo(() => plans.find((p) => p.kind === kind) ?? plans[0], [plans, kind]);
  const partner = state?.partner?.name;
  const weekly = plans.find((p) => p.kind === 'weekly');
  const annual = plans.find((p) => p.kind === 'annual');
  const short = useWindowDimensions().height < 720;
  const saving = weekly && annual ? Math.round((1 - annual.priceValue / (weekly.priceValue * 52)) * 100) : 0;

  const benefits: [IconName, string, string][] = [
    ['cards', `${PACK_QUESTION_COUNT} more questions`, `${PACKS.length} packs, from date night to the future`],
    ['pair', partner ? `Covers you and ${partner}` : 'One plan covers you both', 'Your partner gets it all too, free'],
    ['calendar', 'Your whole story', 'Every day you’ve answered, kept'],
  ];

  const buy = async () => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    const r = await purchase(selected);
    setBusy(false);
    if (r === 'purchased') {
      tap('success');
      if (selected.trialDays) trialReminder(selected.trialDays).catch(() => {});
      back();
    } else if (r === 'unavailable') setMessage('Purchases aren’t available on this device right now.');
    else if (r === 'error') setMessage('That didn’t go through. You haven’t been charged.');
  };

  if (plus) {
    return (
      <Screen testID="paywall-owned" footer={<Button testID="paywall-done" title="Done" onPress={back} />}>
        <TopBar left={<IconButton testID="paywall-close" name="close" label="Close" onPress={back} />} />
        <View style={{ alignItems: 'center', marginTop: space.xxxl }}>
          <Logo size={80} />
          <T v="title" style={{ marginTop: space.xl, textAlign: 'center' }}>You have Porchlight Plus</T>
          <T v="body" style={{ marginTop: space.sm, textAlign: 'center' }}>
            {state?.plusFromPartner ? `${partner ?? 'Your partner'}’s plan covers you both. Every pack is open.` : 'Every pack and your whole history are open for both of you.'}
          </T>
        </View>
      </Screen>
    );
  }

  return (
    <Screen testID="paywall" header={
      <TopBar
        left={<IconButton testID="paywall-close" name="close" label="Close" onPress={back} />}
        right={<Link testID="paywall-restore" title={restoring ? 'Checking…' : 'Restore'} onPress={async () => {
          setRestoring(true);
          const ok = await restore();
          setRestoring(false);
          setMessage(ok ? null : 'No earlier purchase found for this account.');
        }} />}
      />
    } footer={
      <View>
        <Button testID="paywall-buy" title={selected?.trialDays ? 'Start my free week' : `Continue with ${NAMES[selected?.kind ?? 'annual']}`} onPress={buy} busy={busy} />
        <T v="small" style={st.fine} testID="paywall-fine">{selected ? finePrint(selected) : ''}</T>
      </View>
    }>
      {short ? null : (
        <View style={st.hero}>
          <View style={st.glow} pointerEvents="none"><Glow width={340} height={180} /></View>
          <View style={{ zIndex: 1 }}><Logo size={52} glow={false} /></View>
        </View>
      )}
      <T v="title" style={[{ textAlign: 'center' }, short && { fontSize: 24, lineHeight: 30 }]}>Go deeper, together</T>
      {short ? null : <T v="body" style={{ textAlign: 'center', marginTop: space.sm }}>Porchlight Plus opens every pack and your whole history, for both of you.</T>}

      <View style={{ marginTop: short ? space.lg : space.xl, gap: short ? space.sm : space.md }}>
        {benefits.map(([icon, title, sub]) => (
          <View key={title} style={st.benefit}>
            <View style={[st.benefitIcon, short && { width: 32, height: 32, borderRadius: 11 }]}><Icon name={icon} size={short ? 17 : 20} color={colors.amberDeep} /></View>
            <View style={{ flex: 1 }}>
              <T v="label">{title}</T>
              {short ? null : <T v="small" style={{ marginTop: 2 }}>{sub}</T>}
            </View>
          </View>
        ))}
      </View>

      <View style={{ marginTop: short ? space.lg : space.xl, gap: space.sm }} accessibilityRole="radiogroup">
        {plans.map((p) => {
          const on = p.kind === kind;
          const pw = perWeek(p);
          return (
            <Pressable key={p.kind} testID={`plan-${p.kind}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${NAMES[p.kind]}, ${planLine(p)}`}
              onPress={() => { tap(); setKind(p.kind); }} style={[st.plan, on && st.planOn]}>
              <View style={[st.radio, on && st.radioOn]}>{on ? <View style={st.radioDot} /> : null}</View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
                  <T v="label" style={{ fontFamily: fonts.semibold }}>{NAMES[p.kind]}</T>
                  {p.kind === 'annual' && saving > 0 ? <View style={st.badge}><T style={st.badgeText}>Save {saving}%</T></View> : null}
                </View>
                <T v="small" style={{ marginTop: 2, color: colors.ink2 }}>{planLine(p)}</T>
              </View>
              {pw ? <T v="small" style={{ color: colors.ink2, fontFamily: fonts.medium }}>{pw}/wk</T> : null}
            </Pressable>
          );
        })}
      </View>

      {selected?.trialDays ? (
        <View style={st.timeline} testID="trial-timeline">
          {[
            ['Today', 'Everything opens for you both'],
            [`Day ${selected.trialDays}`, `Your plan starts. Cancel before then and you pay nothing.`],
          ].map(([d, t], i) => (
            <View key={d} style={st.tlRow}>
              <View style={[st.tlDot, i === 0 && { backgroundColor: colors.amber }]} />
              <T v="small" style={{ width: 54, color: colors.ink, fontFamily: fonts.semibold }}>{d}</T>
              <T v="small" style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
        </View>
      ) : null}

      {message ? <T testID="paywall-message" v="small" style={{ color: colors.rose, textAlign: 'center', marginTop: space.lg }}>{message}</T> : null}
      <View style={st.legal}>
        <Link title="Terms" onPress={() => Linking.openURL(links.terms)} color={colors.ink3} />
        <T v="small">·</T>
        <Link title="Privacy" onPress={() => Linking.openURL(links.privacy)} color={colors.ink3} />
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', height: 84 },
  glow: { position: 'absolute' },
  benefit: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  benefitIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.amberSoft, alignItems: 'center', justifyContent: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.raised, minHeight: 68 },
  planOn: { borderColor: colors.ink },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.ink3, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.ink },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ink },
  badge: { backgroundColor: colors.amberSoft, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.amberDeep, lineHeight: 15 },
  timeline: { marginTop: space.xl, gap: space.md, paddingHorizontal: space.sm },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tlDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.line },
  fine: { textAlign: 'center', marginTop: space.md, fontSize: 12, lineHeight: 16 },
  legal: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm, marginTop: space.md },
});
