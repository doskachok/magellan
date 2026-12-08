import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './app/App';
import reportWebVitals from './reportWebVitals';
import { register as registerServiceWorker } from './serviceWorkerRegistration';
import { trackOverscrollEdge } from './theme/overscroll';
import './i18n';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

trackOverscrollEdge();
reportWebVitals();
registerServiceWorker();
