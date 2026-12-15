import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { STORAGE_KEYS, getKeyStatus, getProfile, getSettings } from '~/lib/storage';
import type { Profile, Settings } from '~/lib/types';

export function useProfileData(): {
  ready: boolean;
  profile: Profile | null;
  settings: Settings | null;
  hasKey: boolean;
} {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [hasKey, setHasKey] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getProfile(), getSettings(), getKeyStatus()]).then(
      ([nextProfile, nextSettings, keyStatus]) => {
        if (cancelled) return;
        setProfile(nextProfile);
        setSettings(nextSettings);
        setHasKey(keyStatus.hasLocal || keyStatus.hasSession);
        setReady(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const listener = (
      changes: Record<string, { newValue?: unknown }>,
      area: string,
    ) => {
      if (area === 'local') {
        const nextProfile = changes[STORAGE_KEYS.profile]?.newValue;
        if (nextProfile) setProfile(nextProfile as Profile);
        const nextSettings = changes[STORAGE_KEYS.settings]?.newValue;
        if (nextSettings) setSettings(nextSettings as Settings);
      }
      if (
        STORAGE_KEYS.llmKey in changes ||
        STORAGE_KEYS.llmKeySession in changes
      ) {
        void getKeyStatus().then((status) =>
          setHasKey(status.hasLocal || status.hasSession),
        );
      }
    };

    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);

  return { ready, profile, settings, hasKey };
}
