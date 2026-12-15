import { useState } from 'react';
import Typography from '@mui/material/Typography';
import { PLATFORM_LABELS, platformFromUrl } from '~/lib/constants';
import type { ScanUpdate } from '~/lib/scan';
import type { SearchSource } from '~/lib/types';
import { formatDate } from '~/lib/util';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Spinner,
} from '~/ui/components';
import { AddIcon, DeleteIcon, SearchIcon } from '~/ui/icons';

export function SavedSearchesCard({
  searches,
  scanning,
  progress,
  onAddSearch,
  onRemoveSearch,
  onScan,
}: {
  searches: SearchSource[];
  scanning: boolean;
  progress: Record<string, ScanUpdate>;
  onAddSearch: (label: string, url: string) => Promise<void>;
  onRemoveSearch: (id: string) => void;
  onScan: (search?: SearchSource) => void;
}) {
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const detectedPlatform = url.trim() ? platformFromUrl(url.trim()) : null;

  const addSearch = async () => {
    setError(null);
    const trimmedLabel = label.trim() || 'Search';
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError('Paste a search results URL first.');
      return;
    }
    try {
      const parsed = new URL(trimmedUrl);
      if (!/^https?:$/.test(parsed.protocol)) {
        throw new Error('Only http(s) URLs are supported.');
      }
    } catch {
      setError('That does not look like a valid URL.');
      return;
    }
    await onAddSearch(trimmedLabel, trimmedUrl);
    setLabel('');
    setUrl('');
  };

  return (
    <Card
      title="Saved searches"
      subtitle="Scan results in a background tab. Scoring stays local."
      actions={
        searches.length > 0 ? (
          <Button
            size="sm"
            variant="primary"
            startIcon={<SearchIcon />}
            onClick={() => onScan()}
            disabled={scanning}
          >
            {scanning ? 'Scanning…' : 'Scan all'}
          </Button>
        ) : undefined
      }
    >
      <div className="grid-2">
        <Field label="Label">
          <Input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Backend — Jakarta"
          />
        </Field>
        <Field
          label="Search results URL"
          hint={
            detectedPlatform
              ? `Detected: ${
                  detectedPlatform === 'generic'
                    ? 'not a supported board (scan will not auto-inject)'
                    : PLATFORM_LABELS[detectedPlatform]
                }`
              : 'Open a search on JobStreet, Glints, LinkedIn, Kalibrr, or Indeed and copy the URL.'
          }
        >
          <Input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://id.jobstreet.com/…"
          />
        </Field>
      </div>
      <div className="row mt-2">
        <Button
          variant="primary"
          size="sm"
          startIcon={<AddIcon />}
          onClick={() => void addSearch()}
          disabled={scanning}
        >
          Add search
        </Button>
        <Typography variant="caption" color="text.secondary">
          Use the results page, not a single job page.
        </Typography>
      </div>

      {error && (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {searches.length > 0 && (
        <div className="mt-3">
          {searches.map((search) => {
            const update = progress[search.id];
            const running =
              scanning &&
              update &&
              update.phase !== 'done' &&
              update.phase !== 'error';
            return (
              <div className="search-row" key={search.id}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row">
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {search.label}
                    </Typography>
                    <Badge tone="neutral">{PLATFORM_LABELS[search.platform]}</Badge>
                    {search.lastScanAt && (
                      <Typography variant="caption" color="text.secondary">
                        last scan {formatDate(search.lastScanAt)}
                      </Typography>
                    )}
                  </div>
                  <div className="search-url">{search.url}</div>
                  {update && (
                    <div className="tiny muted mt-2">
                      {running && <Spinner label={update.message} />}
                      {!running && update.phase === 'done' && update.message}
                      {!running && update.phase === 'error' && (
                        <Typography variant="caption" sx={{ color: 'error.main' }}>
                          {update.message}
                        </Typography>
                      )}
                    </div>
                  )}
                  {!update && search.lastError && (
                    <div className="tiny" style={{ color: 'var(--critical)' }}>
                      {search.lastError}
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  startIcon={<SearchIcon />}
                  onClick={() => onScan(search)}
                  disabled={scanning}
                >
                  Scan
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  startIcon={<DeleteIcon />}
                  onClick={() => onRemoveSearch(search.id)}
                  disabled={scanning}
                >
                  Remove
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {searches.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Add a search URL above, then scan to build a scored shortlist.
        </Typography>
      )}
    </Card>
  );
}
