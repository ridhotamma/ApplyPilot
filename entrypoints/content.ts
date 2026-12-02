import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { adapterForUrl } from '../src/adapters/registry';
import { isApplyClickSafe } from '../src/adapters/shared';
import type { ContentRequest, FindApplyResult } from '../src/lib/messages';
import type { FillReport, JobCard, JobContext } from '../src/lib/types';

async function handle(request: ContentRequest): Promise<unknown> {
  const adapter = adapterForUrl(location.href);

  switch (request.type) {
    case 'PING':
      return { platform: adapter.id, url: location.href };

    case 'GET_JOB': {
      const job = adapter.getJob(document, location.href);
      if (!job) {
        throw new Error(
          'Could not read this job page. Wait for it to finish loading, or use manual capture.',
        );
      }
      return job satisfies JobContext;
    }

    case 'SCAN_SEARCH': {
      const cards = adapter.getSearchResults(document);
      return cards satisfies JobCard[];
    }

    case 'FIND_APPLY': {
      const button = adapter.findApplyButton(document);
      if (!button) {
        return {
          found: false,
          clicked: false,
          message:
            'No Apply control found. The page may use a layout this adapter does not know yet. Click Apply yourself, then use "Fill this form".',
          url: location.href,
        } satisfies FindApplyResult;
      }

      const safety = isApplyClickSafe(button);

      let externalAts: string | null = null;
      const anchor = button.closest('a') as HTMLAnchorElement | null;
      if (anchor?.href) {
        try {
          externalAts = adapter.isExternalAts(new URL(anchor.href));
        } catch {
          externalAts = null;
        }
      }

      if (!request.click) {
        return {
          found: true,
          clicked: false,
          message: safety.reason ?? 'Apply control found.',
          url: location.href,
          externalAts,
        } satisfies FindApplyResult;
      }

      if (!safety.ok) {
        return {
          found: true,
          clicked: false,
          message: safety.reason ?? 'Not safe to click automatically.',
          url: location.href,
          externalAts,
        } satisfies FindApplyResult;
      }

      // Respond before clicking: a same-tab navigation would destroy the message channel.
      window.setTimeout(() => {
        try {
          button.click();
        } catch {
          // The page may have re-rendered; the user can click manually.
        }
      }, 120);

      return {
        found: true,
        clicked: true,
        message: safety.reason ?? 'Clicked the Apply control.',
        url: location.href,
        externalAts,
      } satisfies FindApplyResult;
    }

    case 'FILL_FORM': {
      const report = adapter.fill(document, request.payload);
      let externalAts: string | null = null;
      try {
        externalAts = adapter.isExternalAts(new URL(location.href));
      } catch {
        externalAts = null;
      }
      return { ...report, externalAts } satisfies FillReport;
    }

    default:
      throw new Error('Unknown request.');
  }
}

export default defineContentScript({
  matches: [
    'https://*.jobstreet.co.id/*',
    'https://*.jobstreet.com/*',
    'https://*.jobstreet.com.my/*',
    'https://*.jobstreet.com.sg/*',
    'https://*.glints.com/*',
    'https://*.linkedin.com/*',
    'https://*.kalibrr.com/*',
    'https://*.indeed.com/*',
  ],
  runAt: 'document_idle',

  main() {
    browser.runtime.onMessage.addListener(
      (
        message: unknown,
        _sender: unknown,
        sendResponse: (response: unknown) => void,
      ) => {
        const request = message as ContentRequest;
        if (!request || typeof request !== 'object' || !('type' in request)) {
          return false;
        }

        handle(request)
          .then((data) => sendResponse({ ok: true, data }))
          .catch((error: unknown) => {
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : 'Content script error.',
            });
          });

        return true;
      },
    );
  },
});
