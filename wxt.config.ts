import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'ApplyPilot',
    description:
      'Reads a job detail page and generates a tailored CV and cover letter for manual upload.',
    version: '0.2.0',
    permissions: ['storage', 'sidePanel', 'tabs', 'scripting'],
    host_permissions: [
      'https://*.jobstreet.co.id/*',
      'https://*.jobstreet.com/*',
      'https://*.glints.com/*',
      'https://*.linkedin.com/*',
      'https://*.kalibrr.com/*',
      'https://*.indeed.com/*',
      'https://api.openai.com/*',
      'https://openrouter.ai/*',
      'https://generativelanguage.googleapis.com/*',
      'https://api.commandcode.ai/*',
      'https://opencode.ai/*',
    ],
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    minimum_chrome_version: '116',
    action: {
      default_title: 'ApplyPilot',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
      },
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      96: 'icon/96.png',
      128: 'icon/128.png',
    },
  },
});
