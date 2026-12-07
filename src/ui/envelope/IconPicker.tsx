import { Pressable, StyleSheet } from 'react-native';

import { fr } from '@/i18n/fr';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { radius, sizes, useTheme } from '@/ui/theme';

type IconName = keyof typeof fr.icons;

type IconPickerProps = {
  value: string;
  color: string;
  onChange: (icon: IconName) => void;
};

export function IconPicker({ value, color, onChange }: IconPickerProps) {
  const { colors } = useTheme();

  return (
    <ChoiceGroup label={fr.envelope.icon} wrap>
      {(Object.keys(fr.icons) as IconName[]).map((icon) => (
        <Pressable
          key={icon}
          onPress={() => onChange(icon)}
          accessibilityRole="radio"
          accessibilityState={{ checked: icon === value }}
          accessibilityLabel={fr.icons[icon]}
          style={({ pressed }) => [
            styles.choice,
            { borderColor: icon === value ? colors.primary : 'transparent' },
            pressed && styles.pressed,
          ]}
        >
          <ItemIcon icon={icon} color={color} />
        </Pressable>
      ))}
    </ChoiceGroup>
  );
}

const styles = StyleSheet.create({
  choice: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
