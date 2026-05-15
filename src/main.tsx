import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import { FunnelProvider } from './context/FunnelContext';
import { LegacyPage } from './pages/LegacyPage';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from './services/metaTracking';

function MetaPageViewTracker() {
  const location = useLocation();

  useEffect(() => {
    trackPageView();
  }, [location.pathname]);

  return null;
}

createRoot(document.getElementById('root')!).render(
  <FunnelProvider>
    <BrowserRouter>
      <MetaPageViewTracker />
      <Routes>
        <Route path="/" element={<LegacyPage pageId="landing" />} />
        <Route path="/quiz" element={<LegacyPage pageId="upload" />} />
        <Route path="/quiz/estilo" element={<LegacyPage pageId="style" />} />
        <Route path="/quiz/criando" element={<LegacyPage pageId="generating" />} />
        <Route path="/lead" element={<LegacyPage pageId="lead" />} />
        <Route path="/checkout" element={<LegacyPage pageId="checkout" />} />
        <Route path="/checkout/2" element={<LegacyPage pageId="checkout2" />} />
        <Route path="/01-landing/index.html" element={<Navigate to="/" replace />} />
        <Route path="/02-quiz-1/index.html" element={<Navigate to="/quiz" replace />} />
        <Route path="/02-quiz-2/index.html" element={<Navigate to="/quiz/estilo" replace />} />
        <Route path="/02-quiz-3/index.html" element={<Navigate to="/quiz/criando" replace />} />
        <Route path="/03-lead-collection/index.html" element={<Navigate to="/lead" replace />} />
        <Route path="/04-checkout/index.html" element={<Navigate to="/checkout" replace />} />
        <Route path="/04-checkout-2/index.html" element={<Navigate to="/checkout/2" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </FunnelProvider>,
);
