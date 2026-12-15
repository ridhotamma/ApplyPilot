import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ActiveTab } from '~/lib/tabs';
import type { FillReport } from '~/lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Disclosure,
  EmptyState,
} from '~/ui/components';
import { CheckIcon, OpenInNewIcon } from '~/ui/icons';

export interface ExternalHandoff {
  label: string;
  url: string;
}

export function FillPanelCard({
  fill,
  external,
  busy,
  tabInfo,
  onManualFill,
  onMarkApplied,
  onOpenPdf,
  onOpenExternal,
}: {
  fill: FillReport | null;
  external: ExternalHandoff | null;
  busy: boolean;
  tabInfo: ActiveTab | null;
  onManualFill: () => void;
  onMarkApplied: () => void;
  onOpenPdf: () => void;
  onOpenExternal: (url: string) => void;
}) {
  return (
    <Card title="Form" subtitle="Review fields and uploads, then submit on the page.">
      {external && (
        <Alert
          tone="warn"
          title={`External site: ${external.label}`}
          action={
            <Button
              size="sm"
              onClick={() => {
                if (external.url) onOpenExternal(external.url);
              }}
            >
              Open
            </Button>
          }
        >
          Finish the form on the employer's site. Then mark this application as
          submitted here.
        </Alert>
      )}

      {!fill && !external && (
        <EmptyState
          title="Nothing filled yet"
          body="If you already clicked Apply yourself, fill the current step here. ApplyPilot will not press Submit."
          action={
            <Button
              variant="primary"
              onClick={onManualFill}
              disabled={busy || !tabInfo}
            >
              Fill this form
            </Button>
          }
        />
      )}

      {fill && (
        <div className="stack">
          <div className="row">
            <Badge tone="good">
              {fill.filled.length} field{fill.filled.length === 1 ? '' : 's'} filled
            </Badge>
            {fill.files.length > 0 && (
              <Badge tone="good">
                {fill.files.length} file{fill.files.length === 1 ? '' : 's'} attached
              </Badge>
            )}
          </div>

          {fill.warnings.length > 0 && (
            <Alert tone="warn" title="Check these">
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {fill.warnings.map((warning) => (
                  <Typography key={warning} component="li" variant="caption">
                    {warning}
                  </Typography>
                ))}
              </Box>
            </Alert>
          )}

          {fill.filled.length > 0 && (
            <div>
              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: 'text.secondary' }}
              >
                Filled
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {fill.filled.map((field) => (
                  <Typography
                    key={field}
                    component="li"
                    variant="caption"
                    color="text.secondary"
                  >
                    {field}
                  </Typography>
                ))}
              </Box>
            </div>
          )}

          {fill.files.length > 0 && (
            <div>
              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: 'text.secondary' }}
              >
                Files
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {fill.files.map((file) => (
                  <Typography
                    key={file}
                    component="li"
                    variant="caption"
                    color="text.secondary"
                  >
                    {file}
                  </Typography>
                ))}
              </Box>
            </div>
          )}

          {fill.skipped.length > 0 && (
            <Disclosure title={`Skipped fields (${fill.skipped.length})`}>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {fill.skipped.map((field) => (
                  <Typography
                    key={field}
                    component="li"
                    variant="caption"
                    color="text.secondary"
                  >
                    {field}
                  </Typography>
                ))}
              </Box>
            </Disclosure>
          )}

          <Alert tone="info" title="Review before submitting">
            Confirm the fields, uploads, and any screening questions. Then click
            the platform's Submit button yourself.
          </Alert>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              variant="primary"
              startIcon={<CheckIcon />}
              onClick={onMarkApplied}
              disabled={busy}
            >
              I submitted it
            </Button>
            <Button
              variant="ghost"
              onClick={onManualFill}
              disabled={busy || !tabInfo}
            >
              Fill again
            </Button>
            <Button
              variant="ghost"
              startIcon={<OpenInNewIcon />}
              onClick={onOpenPdf}
            >
              Open CV PDF
            </Button>
          </Stack>
        </div>
      )}

      {external && (
        <Stack direction="row" sx={{ mt: 2 }}>
          <Button
            variant="primary"
            startIcon={<CheckIcon />}
            onClick={onMarkApplied}
            disabled={busy}
          >
            I submitted it externally
          </Button>
        </Stack>
      )}
    </Card>
  );
}
