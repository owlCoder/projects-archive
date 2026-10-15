import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
import { ActorContext } from '../shared/auth/ActorContext';
import { NotifyContext } from '../shared/ui/NotifyContext';
import { AppShell } from './AppShell';
import { actorStorageKey, defaultActor } from './development';

const cache = new QueryClient();

export default function App() {
  const [actor, setActor] = useState(() =>
    __DEVELOPMENT_DEMO__ ? (sessionStorage.getItem(actorStorageKey) ?? defaultActor) : '',
  );
  const [notice, setNotice] = useState('');
  return (
    <QueryClientProvider client={cache}>
      <ActorContext.Provider value={actor}>
        <NotifyContext.Provider value={setNotice}>
          <BrowserRouter>
            <AppShell
              actor={actor}
              notice={notice}
              setActor={(value) => {
                setNotice('');
                if (__DEVELOPMENT_DEMO__) sessionStorage.setItem(actorStorageKey, value);
                setActor(value);
              }}
            />
          </BrowserRouter>
        </NotifyContext.Provider>
      </ActorContext.Provider>
    </QueryClientProvider>
  );
}
