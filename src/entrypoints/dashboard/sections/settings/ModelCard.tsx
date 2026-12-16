import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { browser } from 'wxt/browser';
import { PROVIDER_PRESETS } from '~/lib/constants';
import { testConnection } from '~/lib/llm';
import { errorMessage } from '~/lib/messages';
import type { KeyStatus } from '~/lib/messages';
import type { LlmProvider, Settings } from '~/lib/types';
import { validateSettings } from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { CloseIcon, EditIcon } from '~/ui/icons';

function ModelDialog({
  open,
  settings,
  keyStatus,
  onSave,
  onClose,
  onSaved,
}: {
  open: boolean;
  settings: Settings;
  keyStatus: KeyStatus;
  onSave: (settings: Settings, apiKey: string) => Promise<void>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Settings>(() => ({
    ...settings,
    llm: { ...settings.llm },
  }));
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [permissionMessage, setPermissionMessage] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    setDraft({ ...settings, llm: { ...settings.llm } });
    setApiKey('');
    setSaving(false);
    setTesting(false);
    setError(null);
    setTestResult(null);
    setPermissionMessage(null);
  }, [open, settings]);

  const patchLlm = (patch: Partial<Settings['llm']>) =>
    setDraft((current) => ({
      ...current,
      llm: { ...current.llm, ...patch },
    }));

  const changeProvider = (provider: LlmProvider) => {
    const preset = PROVIDER_PRESETS[provider];
    patchLlm({
      provider,
      baseUrl: preset.baseUrl,
      model: preset.model,
    });
    setPermissionMessage(null);
  };

  const hasKey = keyStatus.hasKey;
  const isCustom = draft.llm.provider === 'custom';
  const { visibleErrors, touch, validateAll } = useFormValidation({
    values: { draft, apiKey, hasKey },
    validate: (values) =>
      validateSettings(values.draft, values.apiKey, values.hasKey),
  });

  const normalizedSettings = (): Settings => ({
    ...draft,
    llm: {
      ...draft.llm,
      model: draft.llm.model.trim(),
      baseUrl: draft.llm.baseUrl.trim(),
    },
  });

  const requestPermission = async () => {
    setPermissionMessage(null);
    try {
      const origin = new URL(draft.llm.baseUrl).origin;
      const granted = await browser.permissions.request({
        origins: [`${origin}/*`],
      });
      setPermissionMessage(
        granted
          ? `Access granted for ${origin}.`
          : 'Permission denied. The extension cannot call that endpoint.',
      );
    } catch {
      setPermissionMessage('Enter a valid base URL first.');
    }
  };

  const handleTest = async () => {
    if (!validateAll()) return;
    setTesting(true);
    setTestResult(null);
    setError(null);
    try {
      const data = await testConnection({
        settings: normalizedSettings(),
        apiKey: apiKey.trim() || undefined,
      });
      setTestResult(`Connected to ${data.model} in ${data.latencyMs} ms.`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!validateAll()) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(normalizedSettings(), apiKey.trim());
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving && !testing) onClose();
      }}
      maxWidth="sm"
      fullWidth
      aria-labelledby="model-dialog-title"
    >
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!saving && !testing) void handleSave();
        }}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <DialogTitle
          id="model-dialog-title"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            pb: 1,
          }}
        >
          Edit model configuration
          <IconButton
            aria-label="Close"
            size="small"
            onClick={onClose}
            disabled={saving || testing}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2.5,
                columnGap: 2,
              }}
            >
              <TextField
                select
                label="Provider"
                value={draft.llm.provider}
                onChange={(event) =>
                  changeProvider(event.target.value as LlmProvider)
                }
              >
                {Object.entries(PROVIDER_PRESETS).map(([id, preset]) => (
                  <MenuItem key={id} value={id}>
                    {preset.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Model"
                required
                error={Boolean(visibleErrors.model)}
                helperText={
                  visibleErrors.model ?? 'Exact model id for your provider.'
                }
                value={draft.llm.model}
                onChange={(event) => patchLlm({ model: event.target.value })}
                onBlur={() => touch('model')}
                placeholder="google/gemini-2.5-flash"
              />
            </Box>

            <TextField
              label="Base URL"
              required
              error={Boolean(visibleErrors.baseUrl)}
              helperText={
                visibleErrors.baseUrl ??
                'OpenAI-compatible URL. /chat/completions is appended.'
              }
              value={draft.llm.baseUrl}
              onChange={(event) => {
                patchLlm({ baseUrl: event.target.value });
                setPermissionMessage(null);
              }}
              onBlur={() => touch('baseUrl')}
              placeholder="https://openrouter.ai/api/v1"
            />

            {isCustom && (
              <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Button
                  size="small"
                  variant="outlined"
                  color="primary"
                  onClick={() => void requestPermission()}
                  disabled={saving || testing}
                >
                  Grant host permission
                </Button>
                <Typography variant="caption" color="text.secondary">
                  Chrome needs explicit access before an extension can call a
                  new domain.
                </Typography>
              </Stack>
            )}
            {permissionMessage && (
              <Alert
                severity={
                  permissionMessage.startsWith('Access granted')
                    ? 'success'
                    : 'warning'
                }
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setPermissionMessage(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {permissionMessage}
              </Alert>
            )}

            <TextField
              label="API key"
              type="password"
              required={!hasKey}
              error={Boolean(visibleErrors.apiKey)}
              helperText={
                visibleErrors.apiKey ??
                (hasKey
                  ? 'Saved locally. Leave blank to keep it.'
                  : 'Paste a key; it is saved locally on this device.')
              }
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              onBlur={() => touch('apiKey')}
              placeholder={hasKey ? '••••••••••••' : 'sk-…'}
              autoComplete="off"
            />

            <TextField
              select
              label="Output language"
              helperText="Auto follows the job description."
              value={draft.languageMode}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  languageMode: event.target.value as Settings['languageMode'],
                }))
              }
            >
              <MenuItem value="auto">Auto from JD</MenuItem>
              <MenuItem value="en">English</MenuItem>
              <MenuItem value="id">Bahasa Indonesia</MenuItem>
            </TextField>

            {testResult && (
              <Alert
                severity="success"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setTestResult(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {testResult}
              </Alert>
            )}
            {error && (
              <Alert
                severity="error"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setError(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {error}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="primary"
            onClick={() => void handleTest()}
            disabled={testing || saving}
          >
            {testing ? 'Testing…' : 'Test connection'}
          </Button>
          <Button
            size="small"
            type="submit"
            variant="contained"
            color="primary"
            disabled={saving || testing}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function ModelCard({
  settings,
  keyStatus,
  onSave,
}: {
  settings: Settings;
  keyStatus: KeyStatus;
  onSave: (settings: Settings, apiKey: string) => Promise<void>;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const provider = PROVIDER_PRESETS[settings.llm.provider];
  const languageLabel =
    settings.languageMode === 'auto'
      ? 'Auto from JD'
      : settings.languageMode === 'en'
        ? 'English'
        : 'Bahasa Indonesia';
  const summaryItems = [
    { label: 'Provider', value: provider.label },
    {
      label: 'Model',
      value: settings.llm.model || provider.model || 'Not set',
    },
    {
      label: 'Base URL',
      value: settings.llm.baseUrl || provider.baseUrl || 'Not set',
    },
    { label: 'API key', value: keyStatus.hasKey ? 'Saved locally' : 'Not set' },
    { label: 'Output language', value: languageLabel },
  ];

  return (
    <>
      <Card>
        <CardHeader
          title="Model"
          subheader="Bring your own key. It stays on this device."
          action={
            <Button
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<EditIcon />}
              onClick={() => {
                setNotice(null);
                setDialogOpen(true);
              }}
            >
              Edit model
            </Button>
          }
        />
        <CardContent>
          <Stack spacing={2.5}>
            {notice && (
              <Alert
                severity="success"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setNotice(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {notice}
              </Alert>
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 1.75,
                columnGap: 3,
              }}
            >
              {summaryItems.map((item) => (
                <Box key={item.label} sx={{ minWidth: 0 }}>
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontWeight: 700,
                      color: 'text.secondary',
                    }}
                  >
                    {item.label}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      mt: 0.25,
                      lineHeight: 1.5,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {item.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Stack>
        </CardContent>
      </Card>

      <ModelDialog
        open={dialogOpen}
        settings={settings}
        keyStatus={keyStatus}
        onSave={onSave}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          setDialogOpen(false);
          setNotice('Settings saved locally.');
        }}
      />
    </>
  );
}
