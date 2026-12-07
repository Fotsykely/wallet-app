import { Text, type TextProps } from 'react-native';

import { typography, useTheme, type ColorToken, type TypographyVariant } from '@/ui/theme';

type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
};

export function AppText({ variant = 'body', color = 'text', style, ...props }: AppTextProps) {
  const { colors } = useTheme();
  return <Text style={[typography[variant], { color: colors[color] }, style]} {...props} />;
}
