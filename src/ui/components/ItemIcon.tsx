import {
  Banknote,
  Bus,
  Gamepad2,
  Inbox,
  Landmark,
  Percent,
  PiggyBank,
  Receipt,
  ShoppingCart,
  Smartphone,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { accentColors, radius, sizes, useTheme, type AccentColor } from '@/ui/theme';

/** The names stored in the database. */
const icons: Record<string, LucideIcon> = {
  banknote: Banknote,
  bus: Bus,
  'gamepad-2': Gamepad2,
  inbox: Inbox,
  landmark: Landmark,
  percent: Percent,
  'piggy-bank': PiggyBank,
  receipt: Receipt,
  'shopping-cart': ShoppingCart,
  smartphone: Smartphone,
};

type ItemIconProps = { icon: string | null; color: string | null };

/** The icon of an envelope, in its color, on a round badge. */
export function ItemIcon({ icon, color }: ItemIconProps) {
  const { colors, isDark } = useTheme();
  const Icon = icons[icon ?? ''] ?? Wallet;
  const accent = accentColors[color as AccentColor] ?? accentColors.emerald;

  return (
    <View style={[styles.badge, { backgroundColor: colors.surfaceRaised }]}>
      <Icon size={sizes.iconMd} color={accent[isDark ? 'dark' : 'light']} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
