import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  ApplicationsIcon,
  LockIcon,
  OverviewIcon,
  ProfileIcon,
  SettingsIcon,
  WorkIcon,
} from '~/ui/icons';
import { DASHBOARD_TABS, type Tab } from '~/entrypoints/dashboard/navigation';

function navIcon(id: Tab) {
  switch (id) {
    case 'overview':
      return <OverviewIcon fontSize="small" />;
    case 'profile':
      return <ProfileIcon fontSize="small" />;
    case 'jobs':
      return <WorkIcon fontSize="small" />;
    case 'applications':
      return <ApplicationsIcon fontSize="small" />;
    case 'settings':
      return <SettingsIcon fontSize="small" />;
  }
}

export function DashboardSidebar({
  tab,
  jobCount,
  applicationCount,
  onNavigate,
}: {
  tab: Tab;
  jobCount: number;
  applicationCount: number;
  onNavigate: (tab: Tab) => void;
}) {
  const countFor = (id: Tab): number | undefined => {
    if (id === 'jobs') return jobCount;
    if (id === 'applications') return applicationCount;
    return undefined;
  };

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        p: 2,
      }}
    >
      <Stack
        direction="row"
        spacing={1.25}
        sx={{ alignItems: 'center', px: 1, mb: 3 }}
      >
        <Avatar
          variant="rounded"
          src="/icon/48.png"
          alt="ApplyPilot"
          sx={{ width: 32, height: 32, bgcolor: '#0a1317' }}
        >
          A
        </Avatar>
        <Typography sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>
          ApplyPilot
        </Typography>
      </Stack>

      <List component="nav" aria-label="Sections" disablePadding>
        {DASHBOARD_TABS.map((item) => {
          const count = countFor(item.id);
          const selected = tab === item.id;
          return (
            <ListItemButton
              key={item.id}
              selected={selected}
              onClick={() => onNavigate(item.id)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                minHeight: 44,
                px: 1.25,
                '&.Mui-selected': {
                  bgcolor: 'grey.100',
                  '&:hover': { bgcolor: 'grey.200' },
                },
                '&.Mui-selected .MuiListItemIcon-root': {
                  color: 'text.primary',
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 32,
                  color: selected ? 'text.primary' : 'text.secondary',
                }}
              >
                {navIcon(item.id)}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                slotProps={{
                  primary: {
                    sx: {
                      fontSize: 14,
                      fontWeight: selected ? 700 : 500,
                      letterSpacing: '-0.14px',
                    },
                  },
                }}
              />
              {typeof count === 'number' && count > 0 && (
                <Chip
                  label={count}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: 10,
                    fontWeight: 700,
                    bgcolor: selected ? 'grey.200' : 'grey.100',
                  }}
                />
              )}
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ mt: 'auto' }}>
        <Divider sx={{ mb: 2 }} />
        <Stack spacing={0.75} sx={{ px: 1.25 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <LockIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
            <Typography variant="caption" sx={{ fontWeight: 700 }}>
              Local only
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Nothing auto-submits.
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}
