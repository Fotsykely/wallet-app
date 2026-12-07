import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { sizes, useTheme, type ColorToken } from '@/ui/theme';

type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  color?: ColorToken;
  disabled?: boolean;
};

export function IconButton({
  icon: Icon,
  label,
  onPress,
  color = 'text',
  disabled = false,
}: IconButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon size={sizes.iconLg} color={colors[color]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.3 },
});
