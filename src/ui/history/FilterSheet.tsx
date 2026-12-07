import { useDatabaseValue } from '@/db/useDatabaseValue';
import { fr } from '@/i18n/fr';
import { getFilterChoices, type HistoryFilters } from '@/services/history';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { TextField } from '@/ui/components/TextField';

const typeChoices = (['expense', 'income', 'transfer'] as const).map((type) => ({
  id: type,
  name: fr.types[type],
}));

type FilterSheetProps = {
  filters: HistoryFilters;
  onChange: (filters: HistoryFilters) => void;
  onClose: () => void;
};

/** Filters apply as soon as they are touched. */
export function FilterSheet({ filters, onChange, onClose }: FilterSheetProps) {
  const { envelopes, accounts, categories } = useDatabaseValue(getFilterChoices);

  const group = (
    label: string,
    key: 'type' | 'envelopeId' | 'accountId' | 'categoryId',
    choices: { id: string; name: string }[],
  ) => (
    <ChoiceGroup label={label} wrap>
      {[{ id: undefined, name: fr.history.all }, ...choices].map(({ id, name }) => (
        <Chip
          key={id ?? 'all'}
          label={name}
          selected={filters[key] === id}
          onPress={() => onChange({ ...filters, [key]: id })}
        />
      ))}
    </ChoiceGroup>
  );

  return (
    <BottomSheet title={fr.history.filters} onClose={onClose}>
      <TextField
        label={fr.history.search}
        value={filters.search ?? ''}
        onChangeText={(search) => onChange({ ...filters, search: search || undefined })}
        returnKeyType="search"
      />
      {group(fr.history.type, 'type', typeChoices)}
      {group(fr.history.envelope, 'envelopeId', envelopes)}
      {group(fr.history.account, 'accountId', accounts)}
      {categories.length > 0 && group(fr.history.category, 'categoryId', categories)}
      <Button variant="ghost" label={fr.history.reset} onPress={() => onChange({})} />
      <Button label={fr.actions.done} onPress={onClose} />
    </BottomSheet>
  );
}
