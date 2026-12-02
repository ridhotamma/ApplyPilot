import '@fontsource-variable/montserrat';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '../../src/ui/styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing side panel root.');
createRoot(root).render(<App />);
