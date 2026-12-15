import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Button } from '~/ui/components';

export function SetupBanner({
  missingCore,
  hasKey,
  onOpenDashboard,
}: {
  missingCore: boolean;
  hasKey: boolean;
  onOpenDashboard: (hash?: string) => void;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 1.5,
        bgcolor: 'grey.50',
      }}
    >
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Finish setup
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {missingCore && !hasKey
            ? 'Add your profile and a model key.'
            : missingCore
              ? 'Add your name, email, and one role.'
              : 'Add a model key to start tailoring.'}
        </Typography>
      </Box>
      <Stack direction="row" spacing={1}>
        {missingCore && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onOpenDashboard('profile')}
          >
            Profile
          </Button>
        )}
        {!hasKey && (
          <Button
            size="sm"
            variant="primary"
            onClick={() => onOpenDashboard('settings')}
          >
            Add key
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
