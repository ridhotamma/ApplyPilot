import { useEffect, useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import {
  Checkbox,
  FormControlLabel,
  MenuItem,
  Typography,
} from '@mui/material';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  FileButton,
  Input,
  Select,
} from '../../../src/ui/components';
import {
  DeleteIcon,
  DownloadIcon,
  UploadFileIcon,
} from '../../../src/ui/icons';
import { PROVIDER_PRESETS } from '../../../src/lib/constants';
import type { LlmProvider, Settings } from '../../../src/lib/types';

interface TestResponse {
  ok: boolean;
  data?: { model: string; latencyMs: number; sample: string };
  error?: string;
}

export function SettingsSection({
  settings,
  keyStatus,
  onSave,
  onExport,
  onImport,
  onDeleteAll,
}: {
  settings: Settings;
  keyStatus: { hasLocal: boolean; hasSession: boolean };
  onSave: (settings: Settings, apiKey: string) => Promise<void>;
  onExport: () => void;
  onImport: (file: File) => void;
  onDeleteAll: () => void;
}) {
  const [draft, setDraft] = useState<Settings>(settings);
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [permissionMessage, setPermissionMessage] = useState<string | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings],
  );

  const hasKey = keyStatus.hasLocal || keyStatus.hasSession;

  const patchLlm = (patch: Partial<Settings['llm']>) =>
    setDraft({ ...draft, llm: { ...draft.llm, ...patch } });
  const patchDefaults = (patch: Partial<Settings['defaults']>) =>
    setDraft({ ...draft, defaults: { ...draft.defaults, ...patch } });

  const changeProvider = (provider: LlmProvider) => {
    const preset = PROVIDER_PRESETS[provider];
    setDraft({
      ...draft,
      llm: {
        ...draft.llm,
        provider,
        baseUrl: preset.baseUrl,
        model: preset.model,
      },
    });
  };

  const save = async () => {
    setError(null);
    setMessage(null);
    if (!draft.llm.model.trim()) {
      setError('Add a model name.');
      return;
    }
    if (!draft.llm.baseUrl.trim()) {
      setError('Add a base URL.');
      return;
    }
    if (!Number.isFinite(draft.dailyCap) || draft.dailyCap < 1) {
      setError('Daily cap must be at least 1.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        { ...draft, dailyCap: Math.min(100, Math.round(draft.dailyCap)) },
        apiKey.trim(),
      );
      setApiKey('');
      setMessage('Settings saved locally.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    setError(null);
    try {
      const response = (await browser.runtime.sendMessage({
        type: 'LLM_TEST',
      })) as TestResponse;
      if (!response.ok || !response.data) {
        throw new Error(response.error ?? 'Connection test failed.');
      }
      setTestResult(
        `Connected to ${response.data.model} in ${response.data.latencyMs} ms.`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Connection test failed.',
      );
    } finally {
      setTesting(false);
    }
  };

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

  const isCustom = draft.llm.provider === 'custom';

  return (
    <div className="stack">
      <Card
        title="Model"
        subtitle="Bring your own key. It stays on this device."
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={() => void save()}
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
              <Button size="sm" onClick={() => void requestPermission()}>
                Grant host permission
              </Button>
              <Typography variant="caption" color="text.secondary">
                Chrome needs explicit access before an extension can call a new
                domain.
              </Typography>
            </div>
          )}
          {permissionMessage && (
            <Alert tone={permissionMessage.startsWith('Access granted') ? 'success' : 'warn'}>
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
                onChange={(event) => setApiKey(event.target.value)}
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

          <div className="row">
            <Button
              variant="secondary"
              onClick={() => void test()}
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

      <Card
        title="Defaults"
        subtitle="Used to fill common screening fields."
      >
        <div className="stack">
          <div className="grid-3">
            <Field label="Output language">
              <Select
                value={draft.languageMode}
                onChange={(event) =>
                  setDraft({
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
            <Field label="Daily application cap" hint="1–100. Resets at midnight.">
              <Input
                type="number"
                min={1}
                max={100}
                value={draft.dailyCap}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    dailyCap: Number.parseInt(event.target.value, 10) || 1,
                  })
                }
              />
            </Field>
            <Field
              label="Must-have keywords"
              hint="Comma separated. Missing keywords lower a job's score."
            >
              <Input
                value={draft.mustHaveKeywords.join(', ')}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    mustHaveKeywords: event.target.value
                      .split(',')
                      .map((item) => item.trim()),
                  })
                }
                placeholder="backend, remote"
              />
            </Field>
          </div>

          <div className="grid-2">
            <Field label="Expected salary">
              <Input
                value={draft.defaults.salaryExpectation}
                onChange={(event) =>
                  patchDefaults({ salaryExpectation: event.target.value })
                }
                placeholder="Rp 25–30 million/month"
              />
            </Field>
            <Field label="Notice period">
              <Input
                value={draft.defaults.noticePeriod}
                onChange={(event) =>
                  patchDefaults({ noticePeriod: event.target.value })
                }
                placeholder="30 days"
              />
            </Field>
            <Field label="Work authorization">
              <Input
                value={draft.defaults.workAuthorization}
                onChange={(event) =>
                  patchDefaults({ workAuthorization: event.target.value })
                }
                placeholder="Yes"
              />
            </Field>
            <Field label="Willing to relocate">
              <Input
                value={draft.defaults.willingToRelocate}
                onChange={(event) =>
                  patchDefaults({ willingToRelocate: event.target.value })
                }
                placeholder="Yes"
              />
            </Field>
            <Field label="Earliest start">
              <Input
                value={draft.defaults.earliestStart}
                onChange={(event) =>
                  patchDefaults({ earliestStart: event.target.value })
                }
                placeholder="Within 30 days"
              />
            </Field>
          </div>

          <div className="row">
            <Button
              variant="primary"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
            {dirty && <Badge tone="warn">unsaved</Badge>}
          </div>
        </div>
      </Card>

      <Card
        title="Data"
        subtitle="No server. Everything stays in this Chrome profile."
      >
        <div className="stack">
          <Typography variant="body2" color="text.secondary">
            Export includes your profile, settings, jobs, CV versions, and
            history. The API key is never included. Delete removes everything.
          </Typography>
          <div className="row">
            <Button
              size="sm"
              startIcon={<DownloadIcon />}
              onClick={onExport}
            >
              Export all data
            </Button>
            <FileButton
              accept="application/json"
              onFile={onImport}
              variant="default"
              startIcon={<UploadFileIcon />}
            >
              Import data
            </FileButton>
            {!confirmDelete ? (
              <Button
                size="sm"
                variant="danger"
                startIcon={<DeleteIcon />}
                onClick={() => setConfirmDelete(true)}
              >
                Delete all local data
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="danger"
                  startIcon={<DeleteIcon />}
                  onClick={() => {
                    setConfirmDelete(false);
                    onDeleteAll();
                  }}
                >
                  Yes, delete everything
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
              </>
            )}
          </div>
          <Typography variant="caption" color="text.secondary">
            Your CV and job descriptions are sent to the model provider only when
            you generate documents. Use a provider whose API terms do not train
            on your data.
          </Typography>
        </div>
      </Card>

      <Card title="About">
        <div className="small muted" style={{ display: 'grid', gap: 6 }}>
          <div>
            <Typography component="span" sx={{ fontWeight: 700 }}>
              ApplyPilot 0.1.0
            </Typography>{' '}
            · Manifest V3 · local-first
          </div>
          <div>
            Five job boards, four model presets plus custom endpoints, storage,
            tabs, and a side panel. Custom endpoints need an explicit grant.
          </div>
          <div>
            Never submits, never solves CAPTCHAs, never bypasses rate limits.
            You are responsible for your accounts and the accuracy of every
            application.
          </div>
          <div>
            Illustrations from Pixabay (Mohamed_hassan). App icon and favicons
            are original ApplyPilot assets.
          </div>
        </div>
      </Card>
    </div>
  );
}
