import { expect, test as base, type BrowserContext, type ConsoleMessage, type Page, type Request, type WebError } from '@playwright/test';

const TRACKED_RESOURCES = new Set(['image', 'font', 'stylesheet', 'script']);
const PENDING_IMAGES_KEY = '__liptapPendingImages';
const pendingRequestsByContext = new WeakMap<BrowserContext, Set<Request>>();

export function getPendingRequestUrls(page: Page): string[] {
  const pending = pendingRequestsByContext.get(page.context());
  return pending ? [...pending].map((request) => `${request.resourceType()}:${request.url()}`) : [];
}

export async function getPendingImageUrls(page: Page): Promise<string[]> {
  return page.evaluate((key) => {
    const pending = (window as unknown as Record<string, Set<HTMLImageElement> | undefined>)[key];
    return pending ? [...pending].map((image) => image.currentSrc || image.getAttribute('src') || '(detached)') : [];
  }, PENDING_IMAGES_KEY);
}

export const test = base.extend<{ guardBrowserErrors: void }>({
  guardBrowserErrors: [async ({ context }, use) => {
    const errors: string[] = [];
    const pendingRequests = new Set<Request>();
    pendingRequestsByContext.set(context, pendingRequests);

    // Track detached `new Image()` loads (used by StudioFloor and useRoomImage) so screenshots
    // wait until image `load`/`error` events finish firing even after initial `networkidle`.
    await context.addInitScript((key) => {
      const pending = new Set<HTMLImageElement>();
      (window as unknown as Record<string, unknown>)[key] = pending;
      const NativeImage = window.Image;
      const srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      const TrackedImage = function Image(width?: number, height?: number) {
        const img = width === undefined ? new NativeImage() : new NativeImage(width, height);
        let token = 0;
        const settle = () => {
          const expected = token;
          queueMicrotask(() => {
            if (token === expected) pending.delete(img);
          });
        };
        img.addEventListener('load', settle);
        img.addEventListener('error', settle);
        if (srcDesc?.get && srcDesc.set) {
          Object.defineProperty(img, 'src', {
            configurable: true,
            get: () => srcDesc.get!.call(img),
            set: (value: string) => {
              token += 1;
              if (value) pending.add(img);
              else pending.delete(img);
              srcDesc.set!.call(img, value);
            },
          });
        }
        return img;
      } as unknown as typeof window.Image;
      TrackedImage.prototype = NativeImage.prototype;
      window.Image = TrackedImage;
    }, PENDING_IMAGES_KEY);

    const onRequest = (request: Request) => {
      if (TRACKED_RESOURCES.has(request.resourceType())) pendingRequests.add(request);
    };
    const onRequestDone = (request: Request) => {
      pendingRequests.delete(request);
    };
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
    context.on('request', onRequest);
    context.on('requestfinished', onRequestDone);
    context.on('requestfailed', onRequestDone);
    context.on('console', onConsole);
    context.on('weberror', onWebError);
    try {
      await use();
    } finally {
      context.off('request', onRequest);
      context.off('requestfinished', onRequestDone);
      context.off('requestfailed', onRequestDone);
      context.off('console', onConsole);
      context.off('weberror', onWebError);
      pendingRequestsByContext.delete(context);
      expect(errors, 'Browser console errors and uncaught exceptions').toEqual([]);
    }
  }, { auto: true }],
});

export { expect };
