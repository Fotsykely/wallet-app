import {
  Banknote,
  Bus,
  Car,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Inbox,
  Landmark,
  Percent,
  PiggyBank,
  Plane,
  Receipt,
  Shirt,
  ShoppingCart,
  Smartphone,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { accentColors, radius, sizes, useTheme, type AccentColor } from '@/ui/theme';

/** The names stored in the database. */
const icons: Record<string, LucideIcon> = {
  banknote: Banknote,
  bus: Bus,
  car: Car,
  'gamepad-2': Gamepad2,
  gift: Gift,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  house: House,
  inbox: Inbox,
  landmark: Landmark,
  percent: Percent,
  'piggy-bank': PiggyBank,
  plane: Plane,
  receipt: Receipt,
  shirt: Shirt,
  'shopping-cart': ShoppingCart,
  smartphone: Smartphone,
  utensils: Utensils,
  wallet: Wallet,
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
