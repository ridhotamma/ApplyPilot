import { Checkbox, FormControlLabel, MenuItem, Typography } from '@mui/material';
import { PROVIDER_PRESETS } from '~/lib/constants';
import type { KeyStatus } from '~/lib/messages';
import type { LlmProvider, Settings } from '~/lib/types';
import { Alert, Button, Card, Field, Input, Select } from '~/ui/components';

export function ModelCard({
  draft,
  apiKey,
  keyStatus,
  saving,
  testing,
  dirty,
  error,
  message,
  testResult,
  permissionMessage,
  onDraftChange,
  onApiKeyChange,
  onSave,
  onTest,
  onRequestPermission,
}: {
  draft: Settings;
  apiKey: string;
  keyStatus: KeyStatus;
  saving: boolean;
  testing: boolean;
  dirty: boolean;
  error: string | null;
  message: string | null;
  testResult: string | null;
  permissionMessage: string | null;
  onDraftChange: (next: Settings) => void;
  onApiKeyChange: (value: string) => void;
  onSave: () => void;
  onTest: () => void;
  onRequestPermission: () => void;
}) {
  const patchLlm = (patch: Partial<Settings['llm']>) =>
    onDraftChange({ ...draft, llm: { ...draft.llm, ...patch } });

  const changeProvider = (provider: LlmProvider) => {
    const preset = PROVIDER_PRESETS[provider];
    patchLlm({
      provider,
      baseUrl: preset.baseUrl,
      model: preset.model,
    });
  };

  const hasKey = keyStatus.hasLocal || keyStatus.hasSession;
  const isCustom = draft.llm.provider === 'custom';

  return (
    <Card
      title="Model"
      subtitle="Bring your own key. It stays on this device."
      actions={
        <Button
          size="sm"
          variant="primary"
          onClick={onSave}
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
      }
    >
      <div className="stack">
        <div className="grid-2">
          <Field label="Provider">
            <Select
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
            </Select>
          </Field>
          <Field
            label="Model"
            hint="Editable. Use the exact model id your provider expects."
          >
            <Input
              value={draft.llm.model}
              onChange={(event) => patchLlm({ model: event.target.value })}
              placeholder="google/gemini-2.5-flash"
            />
          </Field>
        </div>

        <Field
          label="Base URL"
          hint="OpenAI-compatible endpoint. /chat/completions is appended automatically."
        >
          <Input
            value={draft.llm.baseUrl}
            onChange={(event) => patchLlm({ baseUrl: event.target.value })}
            placeholder="https://openrouter.ai/api/v1"
          />
        </Field>

        {isCustom && (
          <div className="row">
            <Button size="sm" onClick={onRequestPermission}>
              Grant host permission
            </Button>
            <Typography variant="caption" color="text.secondary">
              Chrome needs explicit access before an extension can call a new domain.
            </Typography>
          </div>
        )}
        {permissionMessage && (
          <Alert
            tone={
              permissionMessage.startsWith('Access granted') ? 'success' : 'warn'
            }
          >
            {permissionMessage}
          </Alert>
        )}

        <div className="grid-2">
          <Field
            label="API key"
            hint={
              hasKey
                ? 'A key is saved. Leave blank to keep it.'
                : 'Paste a key with access to the selected model.'
            }
          >
            <Input
              type="password"
              value={apiKey}
              onChange={(event) => onApiKeyChange(event.target.value)}
              placeholder={hasKey ? '••••••••••••' : 'sk-…'}
              autoComplete="off"
            />
          </Field>
          <Field label="Key storage">
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={draft.llm.sessionOnly}
                  onChange={(event) =>
                    patchLlm({ sessionOnly: event.target.checked })
                  }
                />
              }
              label="Session-only (clears when Chrome restarts)"
              sx={{
                m: 0,
                '& .MuiFormControlLabel-label': { fontSize: 14 },
              }}
            />
            <Typography variant="caption" color="text.secondary">
              {keyStatus.hasLocal && 'Saved in local storage. '}
              {keyStatus.hasSession && 'Saved in session storage. '}
              {!hasKey && 'No key saved yet.'}
            </Typography>
          </Field>
        </div>

        <Field
          label="Output language"
          hint="Auto uses the job description language."
        >
          <Select
            value={draft.languageMode}
            onChange={(event) =>
              onDraftChange({
                ...draft,
                languageMode: event.target.value as Settings['languageMode'],
              })
            }
          >
            <MenuItem value="auto">Auto from JD</MenuItem>
            <MenuItem value="en">English</MenuItem>
            <MenuItem value="id">Bahasa Indonesia</MenuItem>
          </Select>
        </Field>

        <div className="row">
          <Button
            variant="secondary"
            onClick={onTest}
            disabled={testing || saving}
          >
            {testing ? 'Testing…' : 'Test connection'}
          </Button>
          {dirty && (
            <Typography variant="caption" color="text.secondary">
              You have unsaved changes. Test uses the saved configuration.
            </Typography>
          )}
        </div>

        {testResult && <Alert tone="success">{testResult}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        {message && <Alert tone="success">{message}</Alert>}
      </div>
    </Card>
  );
}
