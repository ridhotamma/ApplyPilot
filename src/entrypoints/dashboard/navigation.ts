export type Tab = 'profile' | 'settings';

export const DASHBOARD_TABS: { id: Tab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'settings', label: 'Settings' },
];

export const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  profile: {
    title: 'Profile',
    subtitle: 'The facts every tailored CV and cover letter is built from.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Model provider, output language, and local data.',
  },
};

export function initialTab(): Tab {
  const hash = location.hash.replace(/^#/, '');
  return DASHBOARD_TABS.some((tab) => tab.id === hash) ? (hash as Tab) : 'profile';
}
