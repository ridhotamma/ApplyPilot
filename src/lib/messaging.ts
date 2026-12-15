import { browser } from 'wxt/browser';
import type { RuntimeFailure } from '~/lib/messages';

export interface MessageRequest {
  type: string;
}

function isMessageRequest(value: unknown): value is MessageRequest {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  return typeof (value as { type?: unknown }).type === 'string';
}

function defaultSerializeError(error: unknown): RuntimeFailure {
  return {
    ok: false,
    error:
      error instanceof Error ? error.message : 'Unexpected extension error.',
  };
}

export interface MessageHandlerOptions<TRequest extends MessageRequest> {
  serializeError?: (error: unknown) => RuntimeFailure;
  onError?: (
    error: unknown,
    request: TRequest,
    failure: RuntimeFailure,
  ) => void;
}

export function registerMessageHandler<TRequest extends MessageRequest>(
  handler: (request: TRequest) => Promise<unknown>,
  options: MessageHandlerOptions<TRequest> = {},
): void {
  const serializeError = options.serializeError ?? defaultSerializeError;

  browser.runtime.onMessage.addListener(
    (
      message: unknown,
      _sender: unknown,
      sendResponse: (response: unknown) => void,
    ) => {
      if (!isMessageRequest(message)) return false;
      const request = message as TRequest;

      handler(request)
        .then((data) => sendResponse({ ok: true, data }))
        .catch((error: unknown) => {
          const failure = serializeError(error);
          options.onError?.(error, request, failure);
          sendResponse(failure);
        });

      return true;
    },
  );
}
