import './styles/index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App.jsx';
import { isIndividual, isPlatform } from './config/organisation.js';
import { SMARTTEST } from './config/brand.js';

const isPublicLanding = window.location.pathname === '/';
if (isPublicLanding) {
  document.querySelector('meta[name="description"]').content =
    'Run exams, practise by topic, and review results with ' + SMARTTEST.name + '.';
}

if (isIndividual || isPlatform || isPublicLanding) {
  document.title = SMARTTEST.name;
  const favicon = document.createElement('link');
  favicon.rel = 'icon';
  favicon.type = 'image/png';
  favicon.href = SMARTTEST.logoUrl;
  document.head.append(favicon);
}

// Also covers dialogs rendered through portals and the standalone exam layout.
if (isIndividual) document.body.classList.add('individual-app');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
