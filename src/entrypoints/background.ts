import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import {
  LlmError,
  generateCoverLetter,
  generateCv,
  parseCvText,
  testConnection,
} from '~/lib/llm';
import type { RuntimeFailure, RuntimeRequest } from '~/lib/messages';
import { registerMessageHandler } from '~/lib/messaging';
import { getKeyStatus, logDiagnostic } from '~/lib/storage';

function serializeError(error: unknown): RuntimeFailure {
  if (error instanceof LlmError) {
    return { ok: false, error: error.message, code: error.code };
  }
  return {
    ok: false,
    error: error instanceof Error ? error.message : 'Unexpected extension error.',
  };
}

async function handle(request: RuntimeRequest): Promise<unknown> {
  switch (request.type) {
    case 'LLM_TEST':
      return testConnection();

    case 'LLM_GENERATE_CV':
      return generateCv(request.profile, request.job, request.languageMode);

    case 'LLM_GENERATE_COVER_LETTER':
      return generateCoverLetter(
        request.profile,
        request.job,
        request.languageMode,
        request.cv,
      );

    case 'LLM_PARSE_CV':
      return { parsed: await parseCvText(request.text) };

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

  registerMessageHandler(handle, {
    serializeError,
    onError: (error, request, failure) => {
      if (!(error instanceof LlmError)) {
        void logDiagnostic('background', `${request.type}: ${failure.error}`, 'error');
      }
    },
  });
});
