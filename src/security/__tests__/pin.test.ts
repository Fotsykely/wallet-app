import * as SecureStore from 'expo-secure-store';

import { checkPin, hasPin, savePin } from '../pin';

const { items } = SecureStore as unknown as { items: Map<string, string> };

beforeEach(() => items.clear());

describe('savings code', () => {
  it('is never stored as typed, and is salted', async () => {
    await savePin('4821');
    const first = items.get('savings_pin')!;
    await savePin('4821');

    // Only a salt and a SHA-256 hash: the code itself is nowhere.
    expect(JSON.parse(first)).toEqual({
      salt: expect.stringMatching(/^[0-9a-f]{32}$/),
      hash: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(items.get('savings_pin')).not.toBe(first);
    expect(await hasPin()).toBe(true);
  });

  it('accepts the right code only', async () => {
    await savePin('4821');

    expect(await checkPin('0000', 0)).toBe('wrong');
    expect(await checkPin('4821', 0)).toBe('ok');
  });

  it('blocks for a minute after five wrong codes, even for the right one', async () => {
    await savePin('4821');
    for (let i = 0; i < 4; i++) expect(await checkPin('0000', 1000)).toBe('wrong');

    expect(await checkPin('0000', 1000)).toBe('blocked');
    expect(await checkPin('4821', 30_000)).toBe('blocked');
    expect(await checkPin('4821', 61_000)).toBe('ok');
  });

  it('refuses everything when no code was chosen', async () => {
    expect(await hasPin()).toBe(false);
    expect(await checkPin('0000', 0)).toBe('wrong');
  });
});
