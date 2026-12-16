import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { CheckIcon } from '~/ui/icons';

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
    <Stack spacing={2}>
      <Paper
        variant="outlined"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 2,
          p: 3.5,
          borderRadius: '22px',
          textAlign: 'center',
          background:
            'linear-gradient(180deg, #fbfcff 0%, #ffffff 100%)',
        }}
      >
        <Box
          component="img"
          src={
            !hasKey
              ? '/illustrations/checklist.svg'
              : '/illustrations/setup-launch.svg'
          }
          alt={!hasKey ? 'Checklist illustration' : 'Rocket launch illustration'}
          sx={{
            display: 'block',
            width: 120,
            height: 96,
            objectFit: 'contain',
          }}
        />
        <Box>
          <Typography
            component="h3"
            variant="h3"
            sx={{ fontSize: 17, fontWeight: 600, lineHeight: 1.4 }}
          >
            Finish setup
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 0.75, lineHeight: 1.6 }}
          >
            Add your model key first, then complete your profile before
            generating documents.
          </Typography>
        </Box>
      </Paper>

      <Stack spacing={1.5}>
        <Paper
          variant="outlined"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.75,
            p: 2,
            borderRadius: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>
              1. Model provider & API key
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 0.5, lineHeight: 1.5 }}
            >
              {hasKey
                ? 'Your API key is saved.'
                : 'Connect a model provider and add an API key first.'}
            </Typography>
          </Box>
          {hasKey ? (
            <Chip
              icon={<CheckIcon />}
              label="Ready"
              size="small"
              sx={{
                flex: 'none',
                height: 24,
                bgcolor: '#edf8f1',
                color: '#0f7a3d',
                fontSize: 11,
                fontWeight: 700,
                '& .MuiChip-icon': { color: 'inherit' },
              }}
            />
          ) : (
            <Button
              size="small"
              variant="contained"
              color="primary"
              onClick={() => onOpenDashboard('settings')}
              sx={{ flex: 'none', whiteSpace: 'nowrap' }}
            >
              Add key
            </Button>
          )}
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.75,
            p: 2,
            borderRadius: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>
              2. Profile
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 0.5, lineHeight: 1.5 }}
            >
              {missingCore
                ? 'Then let AI analyze and structure your profile from a PDF or links.'
                : 'Your profile is ready.'}
            </Typography>
          </Box>
          {missingCore ? (
            <Button
              size="small"
              variant="contained"
              color="primary"
              onClick={() => onOpenDashboard('profile-details')}
              sx={{ flex: 'none', whiteSpace: 'nowrap' }}
            >
              Open profile
            </Button>
          ) : (
            <Chip
              icon={<CheckIcon />}
              label="Ready"
              size="small"
              sx={{
                flex: 'none',
                height: 24,
                bgcolor: '#edf8f1',
                color: '#0f7a3d',
                fontSize: 11,
                fontWeight: 700,
                '& .MuiChip-icon': { color: 'inherit' },
              }}
            />
          )}
        </Paper>
      </Stack>
    </Stack>
  );
}
