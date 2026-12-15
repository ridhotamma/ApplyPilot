export type Tab = 'overview' | 'profile' | 'jobs' | 'applications' | 'settings';

export const DASHBOARD_TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'applications', label: 'Applications' },
  { id: 'settings', label: 'Settings' },
];

export const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Your job search at a glance.',
  },
  profile: {
    title: 'Profile',
    subtitle: 'The facts every tailored CV and cover letter is built from.',
  },
  jobs: {
    title: 'Jobs',
    subtitle: 'Scan saved searches, then open the roles worth tailoring.',
  },
  applications: {
    title: 'Applications',
    subtitle: 'Everything you have sent, with status and notes.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Model, defaults, and local data.',
  },
};

export function initialTab(): Tab {
  const hash = location.hash.replace(/^#/, '');
  return DASHBOARD_TABS.some((tab) => tab.id === hash) ? (hash as Tab) : 'overview';
}
