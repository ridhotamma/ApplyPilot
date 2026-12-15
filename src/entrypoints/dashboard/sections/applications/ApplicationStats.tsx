import Box from '@mui/material/Box';
import { applicationStats } from '~/lib/applications';
import type { Application } from '~/lib/types';
import { StatCard } from '~/ui/components';

export function ApplicationStats({
  applications,
}: {
  applications: Application[];
}) {
  const counts = applicationStats(applications);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
        gap: 2,
      }}
    >
      <StatCard label="Tracked" value={counts.total} />
      <StatCard label="Submitted" value={counts.submitted} />
      <StatCard label="In play" value={counts.inPlay} />
      <StatCard label="Offers" value={counts.offers} />
    </Box>
  );
}
