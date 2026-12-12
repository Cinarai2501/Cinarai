import assert from 'node:assert/strict';
import test from 'node:test';
import { LANGUAGE_STORAGE_KEY, readAppLanguage, saveAppLanguage } from './language';

test('defaults to Indonesian when no supported language is saved', () => {
  assert.equal(readAppLanguage({ getItem: () => null }), 'id');
  assert.equal(readAppLanguage({ getItem: () => 'fr' }), 'id');
});

test('restores a saved language and persists a new selection', () => {
  let storedValue: string | null = null;
  const storage = {
    getItem: () => storedValue,
    setItem: (key: string, value: string) => {
      assert.equal(key, LANGUAGE_STORAGE_KEY);
      storedValue = value;
    },
  };

  saveAppLanguage(storage, 'en');
  assert.equal(readAppLanguage(storage), 'en');

  saveAppLanguage(storage, 'id');
  assert.equal(readAppLanguage(storage), 'id');
});
