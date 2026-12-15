import '@fontsource-variable/montserrat';
import { createRoot } from 'react-dom/client';
import { App } from '~/entrypoints/dashboard/App';
import { AppProviders } from '~/ui/AppProviders';
import '~/ui/styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing dashboard root.');
createRoot(root).render(
  <AppProviders>
    <App />
  </AppProviders>,
);
