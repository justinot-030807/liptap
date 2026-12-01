import { useInterfaceSettings } from './settings';
import { titleMessages } from './titleMessages';
import { translateMessage } from './translateMessage';

export function useTitleText() {
  const language = useInterfaceSettings((settings) => settings.language);
  return (key: keyof typeof titleMessages, values?: Record<string, string | number>) =>
    translateMessage(language, titleMessages[key], values);
}
