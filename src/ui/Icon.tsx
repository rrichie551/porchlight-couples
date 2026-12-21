import React from 'react';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { colors } from './theme';

export type IconName =
  | 'sun' | 'pair' | 'cards' | 'gear' | 'close' | 'back' | 'chevron' | 'heart' | 'heartFill' | 'lock'
  | 'share' | 'copy' | 'check' | 'bell' | 'send' | 'key' | 'plus' | 'calendar' | 'star' | 'trash' | 'mail' | 'spark';

const paths: Record<IconName, string> = {
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 2.75v1.5M12 19.75v1.5M4.4 4.4l1.06 1.06M18.54 18.54l1.06 1.06M2.75 12h1.5M19.75 12h1.5M4.4 19.6l1.06-1.06M18.54 5.46l1.06-1.06',
  pair: 'M9 17.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM15 17.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z',
  cards: 'M7 4.75h10a1.25 1.25 0 0 1 1.25 1.25v12A1.25 1.25 0 0 1 17 19.25H7A1.25 1.25 0 0 1 5.75 18V6A1.25 1.25 0 0 1 7 4.75ZM9 2.75h8.5A2.75 2.75 0 0 1 20.25 5.5V16M9 9.5h6M9 13h4',
  gear: 'M12 15.25a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5ZM19.4 13.5a7.6 7.6 0 0 0 0-3l1.85-1.4-1.9-3.3-2.15.9a7.5 7.5 0 0 0-2.6-1.5L14.3 2.9h-3.8l-.3 2.3a7.5 7.5 0 0 0-2.6 1.5l-2.15-.9-1.9 3.3L5.4 10.5a7.6 7.6 0 0 0 0 3L3.55 14.9l1.9 3.3 2.15-.9a7.5 7.5 0 0 0 2.6 1.5l.3 2.3h3.8l.3-2.3a7.5 7.5 0 0 0 2.6-1.5l2.15.9 1.9-3.3-1.85-1.4Z',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  chevron: 'M9.5 5.5 16 12l-6.5 6.5',
  heart: 'M12 19.5s-7.25-4.3-7.25-9.6A4.15 4.15 0 0 1 12 7.35a4.15 4.15 0 0 1 7.25 2.55c0 5.3-7.25 9.6-7.25 9.6Z',
  heartFill: 'M12 19.5s-7.25-4.3-7.25-9.6A4.15 4.15 0 0 1 12 7.35a4.15 4.15 0 0 1 7.25 2.55c0 5.3-7.25 9.6-7.25 9.6Z',
  lock: 'M7.25 10.75V8a4.75 4.75 0 0 1 9.5 0v2.75M6.5 10.75h11a1.25 1.25 0 0 1 1.25 1.25v6.5a1.25 1.25 0 0 1-1.25 1.25h-11a1.25 1.25 0 0 1-1.25-1.25V12a1.25 1.25 0 0 1 1.25-1.25Z',
  share: 'M12 3.75v11M8 7.5l4-3.75 4 3.75M7.25 11H6.5a1.25 1.25 0 0 0-1.25 1.25v6.5A1.25 1.25 0 0 0 6.5 20h11a1.25 1.25 0 0 0 1.25-1.25v-6.5A1.25 1.25 0 0 0 17.5 11h-.75',
  copy: 'M9 8.75h9a1.25 1.25 0 0 1 1.25 1.25v9A1.25 1.25 0 0 1 18 20.25H9A1.25 1.25 0 0 1 7.75 19v-9A1.25 1.25 0 0 1 9 8.75ZM16.25 8.75V6A1.25 1.25 0 0 0 15 4.75H6A1.25 1.25 0 0 0 4.75 6v9A1.25 1.25 0 0 0 6 16.25h1.75',
  check: 'm5.5 12.5 4.25 4.25L18.5 8',
  bell: 'M6.25 16.75V11a5.75 5.75 0 0 1 11.5 0v5.75l1.5 1.5H4.75l1.5-1.5ZM10 20.5a2.1 2.1 0 0 0 4 0',
  send: 'M20.25 3.75 10.5 13.5M20.25 3.75l-6 16.5-3.75-6.75-6.75-3.75 16.5-6Z',
  key: 'M14.5 13.25a4.75 4.75 0 1 0-4.6-3.55l-5.65 5.65v3.4h3.4v-2h2v-2h2l1.3-1.3a4.7 4.7 0 0 0 1.55-.2ZM16 7.75h.01',
  plus: 'M12 5v14M5 12h14',
  calendar: 'M6 5.75h12a1.25 1.25 0 0 1 1.25 1.25v11A1.25 1.25 0 0 1 18 19.25H6A1.25 1.25 0 0 1 4.75 18V7A1.25 1.25 0 0 1 6 5.75ZM4.75 10h14.5M8.5 3.75v3.5M15.5 3.75v3.5',
  star: 'm12 4 2.4 4.9 5.35.78-3.87 3.77.91 5.33L12 16.27l-4.79 2.51.91-5.33L4.25 9.68l5.35-.78L12 4Z',
  trash: 'M4.75 7h14.5M9.5 7V4.75h5V7M6.75 7l.75 12.25h9l.75-12.25',
  mail: 'M5 6.25h14A1.25 1.25 0 0 1 20.25 7.5v9A1.25 1.25 0 0 1 19 17.75H5A1.25 1.25 0 0 1 3.75 16.5v-9A1.25 1.25 0 0 1 5 6.25ZM4.25 7l7.75 6 7.75-6',
  spark: 'M12 3.5c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5 4.4-.6 5.9-2.1 6.5-6.5Z',
};

export function Icon({ name, size = 22, color = colors.ink, strokeWidth = 1.6 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const filled = name === 'heartFill' || name === 'spark';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={paths[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill={filled ? color : 'none'} />
    </Svg>
  );
}

/** The Porchlight mark: an arched doorway with a lit lamp inside. */
export function Logo({ size = 64, glow = true }: { size?: number; glow?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <RadialGradient id="g" cx="32" cy="34" r="22" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colors.glow} stopOpacity="0.95" />
          <Stop offset="1" stopColor={colors.glow} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      {glow ? <Circle cx="32" cy="34" r="22" fill="url(#g)" /> : null}
      <Path d="M20 54V29a12 12 0 0 1 24 0v25" stroke={colors.ink} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <Path d="M15 54h34" stroke={colors.ink} strokeWidth="2.4" strokeLinecap="round" />
      <Circle cx="32" cy="35" r="5" fill={colors.amber} />
    </Svg>
  );
}

/** A pack's emblem: its initial in the display serif, on a soft tone. */
export function PackMark({ tone, letter, size = 44 }: { tone: [string, string]; letter: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      <Rect x="0" y="0" width="44" height="44" rx="14" fill={tone[1]} />
      <Circle cx="33" cy="11" r="3" fill={tone[0]} opacity={0.55} />
      <SvgText x="21" y="30.5" fontSize="22" fontFamily="Fraunces_400Regular_Italic" fill={tone[0]} textAnchor="middle">{letter}</SvgText>
    </Svg>
  );
}

/** A soft lamplight glow (radial gradient), for behind a question or the mark. */
export function Glow({ width = 320, height = 240, opacity = 0.55 }: { width?: number; height?: number; opacity?: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <RadialGradient id="lg" cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colors.glow} stopOpacity={opacity} />
          <Stop offset="0.55" stopColor={colors.glow} stopOpacity={opacity * 0.35} />
          <Stop offset="1" stopColor={colors.glow} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill="url(#lg)" />
    </Svg>
  );
}
