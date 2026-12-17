import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { browser } from 'wxt/browser';
import { HistoryIcon, ProfileIcon, SettingsIcon } from '~/ui/icons';
import { DASHBOARD_TABS, type Tab } from '~/entrypoints/dashboard/navigation';

function navIcon(id: Tab) {
  switch (id) {
    case 'profile':
      return <ProfileIcon fontSize="small" />;
    case 'history':
      return <HistoryIcon fontSize="small" />;
    case 'settings':
      return <SettingsIcon fontSize="small" />;
  }
}

export function DashboardSidebar({
  tab,
  onNavigate,
}: {
  tab: Tab;
  onNavigate: (tab: Tab) => void;
}) {
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        p: 2.5,
      }}
    >
      <Stack
        direction="row"
        spacing={1.25}
        sx={{ alignItems: 'center', px: 1, mb: 3.5 }}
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
          const selected = tab === item.id;
          return (
            <ListItemButton
              key={item.id}
              selected={selected}
              onClick={() => onNavigate(item.id)}
              sx={{
                borderRadius: 2,
                mb: 0.75,
                minHeight: 48,
                px: 1.5,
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
                  minWidth: 34,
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
            </ListItemButton>
          );
        })}
      </List>

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{
          mt: 'auto',
          px: 1,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: 0,
        }}
      >
        ApplyPilot v{browser.runtime.getManifest().version}
      </Typography>
    </Box>
  );
}
