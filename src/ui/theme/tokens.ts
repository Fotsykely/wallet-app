import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  income: string;
  expense: string;
  warning: string;
  locked: string;
  /** Behind a bottom sheet. */
  overlay: string;
  shadow: string;
};

export type ColorToken = keyof ThemeColors;

export const darkColors: ThemeColors = {
  background: '#0F172A',
  surface: '#1A2236',
  surfaceRaised: '#232D44',
  border: 'rgba(255, 255, 255, 0.08)',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  primary: '#10B981',
  onPrimary: '#022C22',
  primarySoft: 'rgba(16, 185, 129, 0.14)',
  income: '#34D399',
  expense: '#F87171',
  warning: '#FBBF24',
  locked: '#60A5FA',
  overlay: 'rgba(2, 6, 23, 0.7)',
  shadow: '#000000',
};

export const lightColors: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceRaised: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#475569',
  primary: '#047857',
  onPrimary: '#FFFFFF',
  primarySoft: '#D1FAE5',
  income: '#047857',
  expense: '#DC2626',
  warning: '#B45309',
  locked: '#1D4ED8',
  overlay: 'rgba(15, 23, 42, 0.45)',
  shadow: '#000000',
};

/** Colors the user can give to an envelope or an account. The database stores the key. */
export const accentColors = {
  emerald: { dark: '#34D399', light: '#047857' },
  amber: { dark: '#FBBF24', light: '#B45309' },
  sky: { dark: '#38BDF8', light: '#0369A1' },
  violet: { dark: '#A78BFA', light: '#6D28D9' },
  rose: { dark: '#FB7185', light: '#BE123C' },
  blue: { dark: '#60A5FA', light: '#1D4ED8' },
} as const;

export type AccentColor = keyof typeof accentColors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const sizes = {
  /** Android minimum touch target (dp). */
  touchTarget: 48,
  tabBarHeight: 64,
  fab: 60,
  keypadKey: 52,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
} as const;

export const fontAssets = {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
};

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semiBold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
} as const;

/** The weight is carried by the font family: never combine these with `fontWeight`. */
export const typography = {
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  subtitle: { fontFamily: fonts.semiBold, fontSize: 17, lineHeight: 24 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  headline: { fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 34 },
  display: { fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 48 },
} as const;

export type TypographyVariant = keyof typeof typography;
