import { StyleSheet, View } from 'react-native';

import { fr } from '@/i18n/fr';
import type { EntryOptions } from '@/services/entry';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { DateTimeField } from '@/ui/components/DateTimeField';
import { TextField } from '@/ui/components/TextField';
import { spacing } from '@/ui/theme';

import type { Draft } from './draft';

type OptionalFieldsProps = {
  draft: Draft;
  categories: EntryOptions['categories'];
  onChange: (changes: Partial<Draft>) => void;
  /** Used while the date has not been picked. */
  now: number;
};

export function OptionalFields({ draft, categories, onChange, now }: OptionalFieldsProps) {
  const occurredAt = draft.occurredAt ?? now;
  const setDate = (timestamp: number) => onChange({ occurredAt: timestamp });

  return (
    <View style={styles.fields}>
      <View style={styles.row}>
        <DateTimeField label={fr.form.date} mode="date" value={occurredAt} onChange={setDate} />
        <DateTimeField label={fr.form.time} mode="time" value={occurredAt} onChange={setDate} />
      </View>

      {draft.type !== 'transfer' && categories.length > 0 && (
        <ChoiceGroup label={fr.form.category}>
          <Chip
            label={fr.form.noCategory}
            selected={draft.categoryId === null}
            onPress={() => onChange({ categoryId: null })}
          />
          {categories.map((category) => (
            <Chip
              key={category.id}
              label={category.name}
              selected={draft.categoryId === category.id}
              onPress={() => onChange({ categoryId: category.id })}
            />
          ))}
        </ChoiceGroup>
      )}

      <TextField
        label={fr.form.note}
        placeholder={fr.form.notePlaceholder}
        value={draft.note}
        onChangeText={(note) => onChange({ note })}
        maxLength={140}
        returnKeyType="done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
