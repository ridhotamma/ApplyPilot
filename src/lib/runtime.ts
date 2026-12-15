import { browser } from 'wxt/browser';
import type {
  BackgroundResponse,
  RuntimeRequest,
  RuntimeResponseData,
} from '~/lib/messages';

const DEFAULT_BACKGROUND_TIMEOUT_MS = 310_000;

export async function sendBackground<T extends RuntimeRequest['type']>(
  request: Extract<RuntimeRequest, { type: T }>,
  timeoutMs = DEFAULT_BACKGROUND_TIMEOUT_MS,
): Promise<RuntimeResponseData[T]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('The background worker did not respond in time. Try again.'));
    }, timeoutMs);

    browser.runtime
      .sendMessage(request)
      .then((response: unknown) => {
        clearTimeout(timer);
        const typed = response as BackgroundResponse<T> | undefined;
        if (!typed) {
          reject(new Error('The background worker returned an empty response.'));
          return;
        }
        if (typed.ok) resolve(typed.data);
        else reject(new Error(typed.error));
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      });
  });
}
