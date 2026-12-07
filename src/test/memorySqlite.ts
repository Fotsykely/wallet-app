// Stands in for `expo-sqlite` in screen tests.
export function addDatabaseChangeListener(listener: () => void) {
  const { listeners } = jest.requireMock('@/db/client') as typeof import('./memoryClient');
  listeners.add(listener);
  return { remove: () => listeners.delete(listener) };
}
