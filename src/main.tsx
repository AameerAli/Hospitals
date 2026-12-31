import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { SiteConfigProvider } from './hooks/useSiteConfig';
import App from './App';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <SiteConfigProvider>
          <App />
        </SiteConfigProvider>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>
);
