import { defineContentScript } from 'wxt/utils/define-content-script';
import { handleContentRequest } from '~/adapters/content-handler';
import type { ContentRequest } from '~/lib/messages';
import { registerMessageHandler } from '~/lib/messaging';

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
    registerMessageHandler<ContentRequest>((request) =>
      handleContentRequest(request),
    );
  },
});
