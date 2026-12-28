import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { applyTapizSkin, ToastProvider } from '@tapizlabs/ui';
import '@tapizlabs/ui/fonts';
import './styles.css';
import './presentation-polish.css';
import './student-reliability.css';
import './student-dossier.css';
import './admin-hierarchy.css';
import './public-results.css';
import './question-import.css';
import { AppRouter } from './router.js';

applyTapizSkin('ocean');
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AppRouter />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
