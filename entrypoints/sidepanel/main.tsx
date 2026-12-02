import '@fontsource-variable/montserrat';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppProviders } from '../../src/ui/AppProviders';
import '../../src/ui/styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing side panel root.');
createRoot(root).render(
  <AppProviders>
    <App />
  </AppProviders>,
);
