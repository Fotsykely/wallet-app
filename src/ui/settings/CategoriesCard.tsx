import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { createCategory, deleteCategory, getCategories } from '@/services/categories';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { IconButton } from '@/ui/components/IconButton';
import { TextField } from '@/ui/components/TextField';

export function CategoriesCard() {
  const categories = useDatabaseValue(getCategories);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const outcome = attempt(() => createCategory(appContext, name));
    if (!outcome.ok) return setError(errorMessage(outcome.violation));
    setName('');
    setError(null);
  };

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.categories.title}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {fr.categories.hint}
      </AppText>
      {categories.map((category) => (
        <View key={category.id} style={styles.row}>
          <AppText style={styles.name}>{category.name}</AppText>
          <IconButton
            icon={Trash2}
            color="textMuted"
            label={fr.categories.remove(category.name)}
            onPress={() => attempt(() => deleteCategory(appContext, category.id))}
          />
        </View>
      ))}
      <TextField
        label={fr.categories.name}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
        onSubmitEditing={add}
        maxLength={30}
      />
      {error && (
        <AppText color="expense" accessibilityLiveRegion="assertive">
          {error}
        </AppText>
      )}
      <Button
        variant="secondary"
        label={fr.actions.add}
        disabled={name.trim() === ''}
        onPress={add}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
});
