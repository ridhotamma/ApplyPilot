import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { HomeIcon, RefreshIcon } from '~/ui/icons';

export function SidepanelHeader({
  onOpenDashboard,
  onRefresh,
}: {
  onOpenDashboard: () => void;
  onRefresh: () => void;
}) {
  return (
    <AppBar
      position="sticky"
      color="inherit"
      elevation={0}
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(12px)',
      }}
    >
      <Toolbar
        variant="dense"
        sx={{ minHeight: 64, px: 2.5, gap: 1.25 }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          sx={{ mr: 'auto', alignItems: 'center', minWidth: 0 }}
        >
          <Avatar
            variant="rounded"
            src="/icon/32.png"
            alt="ApplyPilot"
            sx={{ width: 26, height: 26, bgcolor: '#0a1317' }}
          >
            A
          </Avatar>
          <Typography
            sx={{
              fontSize: 16,
              fontWeight: 700,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
            }}
          >
            ApplyPilot
          </Typography>
        </Stack>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', flex: 'none' }}
        >
          <Tooltip title="Open dashboard">
            <IconButton
              aria-label="Open dashboard"
              onClick={onOpenDashboard}
            >
              <HomeIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Refresh this job">
            <IconButton aria-label="Refresh this job" onClick={onRefresh}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Toolbar>
    </AppBar>
  );
}
