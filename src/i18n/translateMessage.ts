import type { Language } from './settings';

const languageIndex = { en: 0, taglish: 1, fil: 2 } as const;

export function translateMessage(
  language: Language,
  messages: readonly [string, string, string],
  values?: Record<string, string | number>,
) {
  const message = messages[languageIndex[language]];
  return values ? message.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match)) : message;
}
