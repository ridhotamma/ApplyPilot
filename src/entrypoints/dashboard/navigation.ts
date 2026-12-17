export type Tab = 'profile' | 'history' | 'settings';

export const DASHBOARD_TABS: { id: Tab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
];

export const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  profile: {
    title: 'Profile',
    subtitle: 'The facts every tailored CV and cover letter is built from.',
  },
  history: {
    title: 'History',
    subtitle: 'Captured jobs and generated documents saved in this browser.',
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
