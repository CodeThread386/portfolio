import { createRoot } from 'react-dom/client';
import App from './App';
import '@fontsource/yatra-one/latin-400.css';
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-600.css';
import '@fontsource/mukta/latin-700.css';
import './site.css';
import './big-screens.css';
import './still.css';
import './story.css';

/* no StrictMode: its double mount would build the WebGL well twice on one canvas */
createRoot(document.getElementById('root')!).render(<App />);
