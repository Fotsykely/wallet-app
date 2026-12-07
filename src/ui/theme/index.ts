import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ThemeColors } from './tokens';

export * from './tokens';

export type Theme = { isDark: boolean; colors: ThemeColors };

const darkTheme: Theme = { isDark: true, colors: darkColors };
const lightTheme: Theme = { isDark: false, colors: lightColors };

/** Follows the phone setting, and falls back to dark (the app's reference look). */
export function useTheme(): Theme {
  return useColorScheme() === 'light' ? lightTheme : darkTheme;
}
