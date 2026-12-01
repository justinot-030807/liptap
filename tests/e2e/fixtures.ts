import { expect, test as base, type ConsoleMessage, type WebError } from '@playwright/test';

export const test = base.extend<{ guardBrowserErrors: void }>({
  guardBrowserErrors: [async ({ context }, use) => {
    const errors: string[] = [];
    const onConsole = (message: ConsoleMessage) => {
      if (message.type() === 'error') {
        const { url, lineNumber } = message.location();
        errors.push(`console.error at ${url}:${lineNumber + 1}: ${message.text()}`);
      }
    };
    const onWebError = (event: WebError) => {
      const error = event.error();
      errors.push(`pageerror: ${error.stack ?? error.message}`);
    };
    context.on('console', onConsole);
    context.on('weberror', onWebError);
    try {
      await use();
    } finally {
      context.off('console', onConsole);
      context.off('weberror', onWebError);
      expect(errors, 'Browser console errors and uncaught exceptions').toEqual([]);
    }
  }, { auto: true }],
});

export { expect };
