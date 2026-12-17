import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { isSupportedPlatform } from '~/lib/constants';
import type { ActiveTab } from '~/lib/tabs';

function EmptyPanel({
  title,
  body,
  error = false,
  illustrationSrc,
  illustrationAlt,
  action,
}: {
  title: string;
  body: string;
  error?: boolean;
  illustrationSrc: string;
  illustrationAlt: string;
  action: ReactNode;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        p: 6,
        borderRadius: 3,
        borderStyle: 'dashed',
        textAlign: 'center',
      }}
    >
      <Box
        component="img"
        src={illustrationSrc}
        alt={illustrationAlt}
        sx={{
          display: 'block',
          width: 120,
          height: 96,
          maxWidth: '100%',
          objectFit: 'contain',
        }}
      />
      <Typography
        component="h3"
        variant="h3"
        sx={{ fontSize: 20, lineHeight: 1.35 }}
      >
        {title}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          maxWidth: 400,
          lineHeight: 1.6,
          color: error ? 'error.main' : 'text.secondary',
          fontWeight: error ? 500 : 400,
        }}
      >
        {body}
      </Typography>
      <Stack
        direction="row"
        spacing={1.5}
        useFlexGap
        sx={{ flexWrap: 'wrap', justifyContent: 'center', mt: 0.5 }}
      >
        {action}
      </Stack>
    </Paper>
  );
}

export function NoJobEmptyState({
  tabInfo,
  error,
  onRetry,
  onManual,
  onOpenDashboard,
}: {
  tabInfo: ActiveTab | null;
  error?: string | null;
  onRetry: () => void;
  onManual: () => void;
  onOpenDashboard: () => void;
}) {
  if (!tabInfo || !/^https?:/i.test(tabInfo.url)) {
    return (
      <EmptyPanel
        title="Open a job detail page"
        body="Open a job on JobStreet, Glints, LinkedIn, Kalibrr, or Indeed and keep that tab active. The panel reads the job description automatically."
        illustrationSrc="/illustrations/job-search.svg"
        illustrationAlt="Job search illustration"
        action={
          <Button
            variant="contained"
            color="primary"
            onClick={onOpenDashboard}
          >
            Dashboard
          </Button>
        }
      />
    );
  }

  if (!isSupportedPlatform(tabInfo.url)) {
    return (
      <EmptyPanel
        title="No job detected"
        body="Open a job detail page on a supported board, or capture this page manually. Manual capture lets you paste the job description yourself."
        illustrationSrc="/illustrations/job-search-alt.svg"
        illustrationAlt="Job capture illustration"
        action={
          <>
            <Button variant="contained" color="primary" onClick={onManual}>
              Capture manually
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              onClick={onOpenDashboard}
            >
              Dashboard
            </Button>
          </>
        }
      />
    );
  }

  return (
    <EmptyPanel
      title="Waiting for this page"
      body={error ?? 'Reload the page, then try again.'}
      error={Boolean(error)}
      illustrationSrc="/illustrations/error.svg"
      illustrationAlt="Page error illustration"
      action={
        <>
          <Button variant="contained" color="inherit" onClick={onRetry}>
            Retry
          </Button>
          <Button variant="outlined" color="inherit" onClick={onManual}>
            Capture manually
          </Button>
        </>
      }
    />
  );
}
