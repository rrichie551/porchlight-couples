import { Platform } from 'react-native';

// Warm paper, ink and one lamplight accent. Calm, quiet, generous space.
export const colors = {
  paper: '#F5F0E8',
  raised: '#FCFAF6',
  sunk: '#ECE5DA',
  ink: '#1D1916',
  ink2: '#5F564E',
  ink3: '#968C82',
  line: '#E3D9CC',
  amber: '#C8762E',
  amberDeep: '#9E5520',
  amberSoft: '#F4E4CF',
  glow: '#F2C48D',
  rose: '#B5534A',
  sage: '#6E8467',
  white: '#FFFFFF',
};

export const fonts = {
  display: 'Fraunces_400Regular',
  displayItalic: 'Fraunces_400Regular_Italic',
  displayMedium: 'Fraunces_500Medium',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 12, md: 18, lg: 24, pill: 999 };
export const MAX_CONTENT = 560;

export const shadow = Platform.select({
  ios: { shadowColor: '#3B2A1A', shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 2 },
  default: { boxShadow: '0 8px 28px rgba(59,42,26,0.07)' } as object,
});

/** A soft, muted tone per question pack, used for its little emblem. */
export const packTones: Record<string, [string, string]> = {
  'long-distance': ['#7C93A6', '#E3EAF0'],
  'date-night': ['#B5534A', '#F3DEDA'],
  'money-talk': ['#6E8467', '#E2E9DF'],
  'future-us': ['#C8762E', '#F4E4CF'],
  childhood: ['#9C7A55', '#EEE3D5'],
  'would-you-rather': ['#8A6F9E', '#E9E1EE'],
  'love-languages': ['#C0697E', '#F4E0E5'],
  'hard-talks': ['#56616E', '#E2E5E9'],
  gratitude: ['#A88A3C', '#F1E9D3'],
  flirty: ['#C44E63', '#F6DEE2'],
};
