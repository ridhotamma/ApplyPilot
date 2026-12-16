import Stack from '@mui/material/Stack';
import type { KeyStatus } from '~/lib/messages';
import type { Settings } from '~/lib/types';
import { DataCard } from '~/entrypoints/dashboard/sections/settings/DataCard';
import { ModelCard } from '~/entrypoints/dashboard/sections/settings/ModelCard';

export function SettingsSection({
  settings,
  keyStatus,
  onSave,
  onExport,
  onImport,
  onDeleteAll,
}: {
  settings: Settings;
  keyStatus: KeyStatus;
  onSave: (settings: Settings, apiKey: string) => Promise<void>;
  onExport: () => void;
  onImport: (file: File) => void;
  onDeleteAll: () => void;
}) {
  return (
    <Stack spacing={3}>
      <ModelCard
        settings={settings}
        keyStatus={keyStatus}
        onSave={onSave}
      />
      <DataCard
        onExport={onExport}
        onImport={onImport}
        onDeleteAll={onDeleteAll}
      />
    </Stack>
  );
}
