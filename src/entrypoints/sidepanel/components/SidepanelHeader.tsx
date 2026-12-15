import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { IconButton } from '~/ui/components';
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
      className="sidepanel-topbar"
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(12px)',
      }}
    >
      <Toolbar variant="dense" sx={{ minHeight: 64, px: 2.5, gap: 1.5 }}>
        <Stack
          direction="row"
          spacing={1.25}
          sx={{ mr: 'auto', alignItems: 'center' }}
        >
          <Avatar
            variant="rounded"
            src="/icon/32.png"
            alt="ApplyPilot"
            sx={{ width: 26, height: 26, bgcolor: '#0a1317' }}
          >
            A
          </Avatar>
          <Typography sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>
            ApplyPilot
          </Typography>
        </Stack>
        <IconButton label="Open dashboard" onClick={onOpenDashboard}>
          <HomeIcon />
        </IconButton>
        <IconButton label="Refresh this job" onClick={onRefresh}>
          <RefreshIcon />
        </IconButton>
      </Toolbar>
    </AppBar>
  );
}
