import type { ContentRequest } from '~/lib/messages';
import type { JobContext } from '~/lib/types';
import { adapterForUrl } from '~/adapters/registry';

export async function handleContentRequest(request: ContentRequest): Promise<unknown> {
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

    default:
      throw new Error('Unknown request.');
  }
}
