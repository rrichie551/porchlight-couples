import React, { useRef } from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors, fonts, MAX_CONTENT, radius, shadow, space } from './theme';
import { Icon, type IconName } from './Icon';

export const NATIVE_DRIVER = Platform.OS !== 'web';

export function tap(kind: 'light' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'small' | 'kicker' | 'name';
const variants: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 27, lineHeight: 34, letterSpacing: -0.4, color: colors.ink },
  heading: { fontFamily: fonts.display, fontSize: 21, lineHeight: 27, letterSpacing: -0.2, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.ink2 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.ink3 },
  kicker: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.ink3 },
  name: { fontFamily: fonts.displayItalic, fontSize: 17, lineHeight: 22, color: colors.ink },
};

export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant; style?: StyleProp<TextStyle> }) {
  return <Text maxFontSizeMultiplier={1.6} {...rest} style={[variants[v], style]} />;
}

/** Full-height page on warm paper with a centered column. */
export function Screen({ children, scroll = true, footer, header, testID, padTop = true }: { children: React.ReactNode; scroll?: boolean; footer?: React.ReactNode; header?: React.ReactNode; testID?: string; padTop?: boolean }) {
  const insets = useSafeAreaInsets();
  const body = <View style={s.column}>{children}</View>;
  // Android draws edge to edge, so the window doesn't shrink for the keyboard: pad on both platforms.
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
    <View testID={testID} style={[s.screen, { paddingTop: padTop ? insets.top : 0 }]}>
      {header ? <View style={s.header}><View style={s.column}>{header}</View></View> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={[s.scroll, { paddingBottom: (footer ? space.lg : insets.bottom + space.xxl) }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {body}
        </ScrollView>
      ) : <View style={[s.scroll, { flex: 1 }]}>{body}</View>}
      {footer ? <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}><View style={s.column}>{footer}</View></View> : null}
    </View>
    </KeyboardAvoidingView>
  );
}

export function Button({
  title, onPress, kind = 'primary', icon, busy, disabled, testID, compact,
}: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'amber'; icon?: IconName; busy?: boolean; disabled?: boolean; testID?: string; compact?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: NATIVE_DRIVER, speed: 40, bounciness: 0 }).start();
  const bg = kind === 'primary' ? colors.ink : kind === 'amber' ? colors.amber : kind === 'secondary' ? colors.raised : 'transparent';
  const fg = kind === 'primary' || kind === 'amber' ? colors.paper : colors.ink;
  return (
    <Animated.View style={{ transform: [{ scale }], alignSelf: compact ? 'flex-start' : 'stretch' }}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
        disabled={disabled || busy}
        onPressIn={() => to(0.97)}
        onPressOut={() => to(1)}
        onPress={() => { tap(); onPress(); }}
        style={[s.btn, compact && s.btnCompact, { backgroundColor: bg, opacity: disabled ? 0.4 : 1 }, kind === 'secondary' && s.btnOutline]}
      >
        {busy ? <ActivityIndicator color={fg} /> : (
          <View style={s.btnRow}>
            {icon ? <Icon name={icon} color={fg} size={19} /> : null}
            <Text style={[s.btnText, { color: fg }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{title}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function Link({ title, onPress, testID, color = colors.ink2, align = 'center' }: { title: string; onPress: () => void; testID?: string; color?: string; align?: 'center' | 'left' }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => [{ paddingVertical: space.sm, alignSelf: align === 'center' ? 'center' : 'flex-start' }, pressed && { opacity: 0.55 }]}>
      <Text style={[s.link, { color }]} maxFontSizeMultiplier={1.4}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, testID, color = colors.ink, size = 22 }: { name: IconName; onPress: () => void; label: string; testID?: string; color?: string; size?: number }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={({ pressed }) => [s.iconBtn, pressed && { backgroundColor: colors.sunk }]}>
      <Icon name={name} color={color} size={size} />
    </Pressable>
  );
}

export function Card({ children, style, testID, tone = 'raised' }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string; tone?: 'raised' | 'sunk' | 'amber' }) {
  const bg = tone === 'raised' ? colors.raised : tone === 'sunk' ? colors.sunk : colors.amberSoft;
  return <View testID={testID} style={[s.card, { backgroundColor: bg }, tone === 'raised' && shadow, tone !== 'raised' && { borderColor: 'transparent' }, style]}>{children}</View>;
}

export function TopBar({ left, title, right }: { left?: React.ReactNode; title?: string; right?: React.ReactNode }) {
  return (
    <View style={s.topBar}>
      <View style={s.side}>{left}</View>
      {title ? <T v="label" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{title}</T> : <View style={{ flex: 1 }} />}
      <View style={[s.side, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

export function Row({ icon, title, detail, onPress, right, testID, danger }: { icon?: IconName; title: string; detail?: string; onPress?: () => void; right?: React.ReactNode; testID?: string; danger?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, pressed && onPress && { backgroundColor: colors.sunk }]}>
      {icon ? <Icon name={icon} color={danger ? colors.rose : colors.ink2} size={20} /> : null}
      <View style={{ flex: 1 }}>
        <T v="label" style={danger && { color: colors.rose }}>{title}</T>
        {detail ? <T v="small" style={{ marginTop: 2 }}>{detail}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron" color={colors.ink3} size={18} /> : null)}
    </Pressable>
  );
}

export function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ marginTop: space.xl }}>
      {title ? <T v="kicker" style={{ marginBottom: space.sm, marginLeft: space.xs }}>{title}</T> : null}
      <View style={s.group}>
        {items.map((c, i) => (
          <View key={i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }}>{c}</View>
        ))}
      </View>
    </View>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={() => { tap(); onPress(); }} style={[s.chip, selected && s.chipOn]}>
      <Text style={[s.chipText, selected && { color: colors.paper }]} maxFontSizeMultiplier={1.3}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({ value, onChange, testID, label }: { value: boolean; onChange: (v: boolean) => void; testID?: string; label: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => { tap(); onChange(!value); }} hitSlop={8}
      style={[s.toggle, { backgroundColor: value ? colors.ink : colors.line }]}>
      <View style={[s.knob, { transform: [{ translateX: value ? 18 : 0 }] }]} />
    </Pressable>
  );
}

export function Pill({ icon, text, testID, tone = 'amber' }: { icon?: IconName; text: string; testID?: string; tone?: 'amber' | 'plain' }) {
  return (
    <View testID={testID} style={[s.pill, tone === 'amber' ? { backgroundColor: colors.amberSoft } : { backgroundColor: colors.sunk }]}>
      {icon ? <Icon name={icon} size={15} color={tone === 'amber' ? colors.amberDeep : colors.ink2} strokeWidth={1.8} /> : null}
      <Text style={[s.pillText, { color: tone === 'amber' ? colors.amberDeep : colors.ink2 }]} maxFontSizeMultiplier={1.3}>{text}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  scroll: { flexGrow: 1, paddingHorizontal: space.xl },
  column: { width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center', flexGrow: 1 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, backgroundColor: colors.paper },
  header: { paddingHorizontal: space.xl, backgroundColor: colors.paper },
  btn: { minHeight: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  btnCompact: { minHeight: 44, paddingHorizontal: space.lg },
  btnOutline: { borderWidth: 1, borderColor: colors.line },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  btnText: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: 0.1 },
  link: { fontFamily: fonts.medium, fontSize: 15, textDecorationLine: 'underline', textDecorationColor: colors.line },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: space.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  topBar: { flexDirection: 'row', alignItems: 'center', minHeight: 56, marginHorizontal: -space.sm },
  side: { minWidth: 56 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 15, paddingHorizontal: space.lg, minHeight: 56 },
  group: { backgroundColor: colors.raised, borderRadius: radius.md, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  chip: { paddingHorizontal: space.lg, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.raised },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
  toggle: { width: 48, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, height: 30, borderRadius: radius.pill },
  pillText: { fontFamily: fonts.semibold, fontSize: 13 },
});
