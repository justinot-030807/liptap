import { useInterfaceSettings, type Language } from './settings';
import { messages, type MessageKey } from './messages';
import { translateMessage } from './translateMessage';

export * from './settings';

export type Translator = (key: MessageKey, values?: Record<string, string | number>) => string;

export function translate(language: Language, key: MessageKey, values?: Record<string, string | number>) {
  return translateMessage(language, messages[key], values);
}

export function useText(): Translator {
  const language = useInterfaceSettings((settings) => settings.language);
  return translators[language];
}

const translators: Record<Language, Translator> = {
  en: (key, values) => translate('en', key, values),
  taglish: (key, values) => translate('taglish', key, values),
  fil: (key, values) => translate('fil', key, values),
};
