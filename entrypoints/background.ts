import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import {
  LlmError,
  generateDocs,
  parseCvText,
  rawChat,
  testConnection,
} from '../src/lib/llm';
import type { RuntimeRequest } from '../src/lib/messages';
import { getKeyStatus, logDiagnostic } from '../src/lib/storage';

function serializeError(error: unknown): {
  ok: false;
  error: string;
  code?: string;
} {
  if (error instanceof LlmError) {
    return { ok: false, error: error.message, code: error.code };
  }
  const message =
    error instanceof Error ? error.message : 'Unexpected extension error.';
  return { ok: false, error: message };
}

async function handle(request: RuntimeRequest): Promise<unknown> {
  switch (request.type) {
    case 'LLM_TEST':
      return testConnection();

    case 'LLM_GENERATE':
      return generateDocs(request.profile, request.job, request.languageMode);

    case 'LLM_PARSE_CV':
      return { parsed: await parseCvText(request.text) };

    case 'LLM_CHAT':
      return { text: await rawChat(request.messages, request.json) };

    case 'GET_KEY_STATUS':
      return getKeyStatus();

    default:
      throw new Error('Unknown background request.');
  }
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
      void browser.tabs.create({
        url: browser.runtime.getURL('/dashboard.html'),
        active: true,
      });
    }
  });

  browser.sidePanel
    ?.setPanelBehavior({ openPanelOnActionClick: true })
    .catch(() => {
      // Older Chrome builds may not support this; the toolbar click still works.
    });

  browser.runtime.onMessage.addListener(
    (
      message: unknown,
      _sender: unknown,
      sendResponse: (response: unknown) => void,
    ) => {
      const request = message as RuntimeRequest;
      if (!request || typeof request !== 'object' || !('type' in request)) {
        return false;
      }

      handle(request)
        .then((data) => sendResponse({ ok: true, data }))
        .catch((error: unknown) => {
          const serialized = serializeError(error);
          if (!(error instanceof LlmError)) {
            void logDiagnostic(
              'background',
              `${request.type}: ${serialized.error}`,
              'error',
            );
          }
          sendResponse(serialized);
        });

      return true;
    },
  );
});
