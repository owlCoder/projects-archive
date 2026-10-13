import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router';
import type { ActorDto } from '../shared/api/contracts';
import { ActorContext, NotifyContext, useApi } from '../shared/api/hooks';
import { Permissions } from '../shared/auth/permissions';
import { ErrorNotice } from '../shared/ui/ErrorNotice';
import { Loading } from '../shared/ui/Layout';
import { SitesPage } from '../features/sites/SitesPage';
import { SitePage } from '../features/sites/SitePage';
import { RegionsPage } from '../features/sites/RegionsPage';
import { BuildingPage } from '../features/spaces/BuildingPage';
import { RoomPage } from '../features/spaces/RoomPage';
import { ZonePage } from '../features/spaces/ZonePage';
import { RackPage } from '../features/racks/RackPage';
import { MyReservationsPage } from '../features/racks/MyReservationsPage';
import { AssetsPage } from '../features/assets/AssetsPage';
import { AssetPage } from '../features/assets/AssetPage';

const cache = new QueryClient();
const actorStorageKey = 'pyxis-demo-actor';
const defaultActor = 'infra-admin';
// Development identities offered by the API's development authentication; unused in production builds.
const demoActors = [
  { value: defaultActor, label: 'Infra administrator' },
  { value: 'operator', label: 'Read-only operator' },
  { value: 'technician', label: 'Technician' },
  { value: 'tenant-a', label: 'Tenant A' },
  { value: 'tenant-b', label: 'Tenant B' },
  { value: 'unauthorized', label: 'Bez dozvola' },
];

function Shell({
  actor,
  setActor,
  notice,
}: {
  actor: string;
  setActor: (actor: string) => void;
  notice: string;
}) {
  const me = useApi<ActorDto>('/api/me');
  const isTenant = me.data?.permissions?.includes(Permissions.reservationsOwn) ?? false;
  return (
    <>
      <aside className="sidebar">
        <NavLink className="brand" to="/sites">
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
          <span>PYXIS</span>
          <span className="brand-sub">Data centar</span>
        </NavLink>
        <p className="nav-label">RADNI PROSTOR</p>
        <nav aria-label="Glavna navigacija">
          <NavLink to="/sites">Lokacije</NavLink>
          <NavLink to="/assets">Oprema</NavLink>
          <NavLink to="/regions">Regioni</NavLink>
          <NavLink to="/my/reservations">Moje rezervacije</NavLink>
        </nav>
        <div className="sidebar-note">
          <span className="environment-dot" />
          Lokalno okruženje
          <span className="sidebar-caption">Infrastruktura · inventar · kapacitet</span>
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar">
          <span className="workspace-name">Operativna evidencija</span>
          {__DEVELOPMENT_DEMO__ && (
            <label>
              Demo identitet
              <select
                aria-label="Demo identitet"
                value={actor}
                onChange={(e) => {
                  cache.clear();
                  setActor(e.target.value);
                }}
              >
                {demoActors.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {__DEVELOPMENT_DEMO__ && (
          <div className="demo-banner">
            <span className="environment-dot" />
            Razvojni identitet · podaci se čuvaju lokalno
          </div>
        )}
        <main>
          {notice && (
            <p role="status" data-testid="command-notice" className="notice success">
              {notice}
            </p>
          )}
          <ErrorNotice error={me.error} />
          <Routes>
            <Route
              path="/"
              element={
                me.isPending ? (
                  <Loading />
                ) : me.data ? (
                  <Navigate replace to={isTenant ? '/my/reservations' : '/sites'} />
                ) : null
              }
            />
            <Route path="/sites" element={<SitesPage />} />
            <Route path="/sites/:id" element={<SitePage />} />
            <Route path="/assets" element={<AssetsPage />} />
            <Route path="/assets/:id" element={<AssetPage />} />
            <Route path="/regions" element={<RegionsPage />} />
            <Route path="/buildings/:id" element={<BuildingPage />} />
            <Route path="/rooms/:id" element={<RoomPage />} />
            <Route path="/zones/:id" element={<ZonePage />} />
            <Route path="/racks/:id" element={<RackPage />} />
            <Route path="/my/reservations" element={<MyReservationsPage />} />
            <Route path="*" element={<p>Stranica nije pronađena.</p>} />
          </Routes>
        </main>
      </div>
    </>
  );
}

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
            <Shell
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
