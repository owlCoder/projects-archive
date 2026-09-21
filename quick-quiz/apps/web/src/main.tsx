import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@quick-quiz/ui/tokens.css';
import './styles.css';
import './question-bank.css';
import { AppRouter } from './router.js';

const queryClient=new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false}}});
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={queryClient}><AppRouter/></QueryClientProvider></StrictMode>);
