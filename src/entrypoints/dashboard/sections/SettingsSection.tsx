import { useEffect, useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import { errorMessage } from '~/lib/messages';
import type { KeyStatus } from '~/lib/messages';
import { sendBackground } from '~/lib/runtime';
import type { Settings } from '~/lib/types';
import { AboutCard } from '~/entrypoints/dashboard/sections/settings/AboutCard';
import { DataCard } from '~/entrypoints/dashboard/sections/settings/DataCard';
import { DefaultsCard } from '~/entrypoints/dashboard/sections/settings/DefaultsCard';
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
  const [draft, setDraft] = useState<Settings>(settings);
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [permissionMessage, setPermissionMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings],
  );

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
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    setError(null);
    try {
      const data = await sendBackground({ type: 'LLM_TEST' });
      setTestResult(`Connected to ${data.model} in ${data.latencyMs} ms.`);
    } catch (caught) {
      setError(errorMessage(caught));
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

  return (
    <div className="stack">
      <ModelCard
        draft={draft}
        apiKey={apiKey}
        keyStatus={keyStatus}
        saving={saving}
        testing={testing}
        dirty={dirty}
        error={error}
        message={message}
        testResult={testResult}
        permissionMessage={permissionMessage}
        onDraftChange={setDraft}
        onApiKeyChange={setApiKey}
        onSave={() => void save()}
        onTest={() => void test()}
        onRequestPermission={() => void requestPermission()}
      />

      <DefaultsCard
        draft={draft}
        saving={saving}
        dirty={dirty}
        onDraftChange={setDraft}
        onSave={() => void save()}
      />

      <DataCard
        onExport={onExport}
        onImport={onImport}
        onDeleteAll={onDeleteAll}
      />

      <AboutCard />
    </div>
  );
}
