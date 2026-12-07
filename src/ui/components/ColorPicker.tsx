import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { fr } from '@/i18n/fr';
import { accentColors, radius, sizes, useTheme, type AccentColor } from '@/ui/theme';

import { ChoiceGroup } from './ChoiceGroup';

type ColorPickerProps = {
  label: string;
  value: string;
  onChange: (color: AccentColor) => void;
};

export function ColorPicker({ label, value, onChange }: ColorPickerProps) {
  const { colors, isDark } = useTheme();

  return (
    <ChoiceGroup label={label} wrap>
      {(Object.keys(accentColors) as AccentColor[]).map((color) => (
        <Pressable
          key={color}
          onPress={() => onChange(color)}
          accessibilityRole="radio"
          accessibilityState={{ checked: color === value }}
          accessibilityLabel={fr.colors[color]}
          style={({ pressed }) => [
            styles.swatch,
            { backgroundColor: accentColors[color][isDark ? 'dark' : 'light'] },
            pressed && styles.pressed,
          ]}
        >
          {color === value && <Check size={sizes.iconLg} color={colors.background} />}
        </Pressable>
      ))}
    </ChoiceGroup>
  );
}

const styles = StyleSheet.create({
  swatch: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
