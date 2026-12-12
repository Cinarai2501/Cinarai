export type AppLanguage = 'id' | 'en';

export const LANGUAGE_STORAGE_KEY = 'cinarai-language';

export function readAppLanguage(storage: Pick<Storage, 'getItem'>): AppLanguage {
  const savedLanguage = storage.getItem(LANGUAGE_STORAGE_KEY);
  return savedLanguage === 'en' ? 'en' : 'id';
}

export function saveAppLanguage(storage: Pick<Storage, 'setItem'>, language: AppLanguage): void {
  storage.setItem(LANGUAGE_STORAGE_KEY, language);
}
