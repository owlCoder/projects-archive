import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router';
import { ActorContext, NotifyContext, useApi } from '../shared/api/client';
import type { AnonymousTypeOfGuidAndGuidAndIReadOnlySetOfstringAndIReadOnlySetOfstringAndboolean as Me } from '../shared/api/contracts';
import { ErrorNotice } from '../shared/ui/components';
import { SitesPage, SitePage, RegionsPage } from '../features/sites/pages';
import { BuildingPage, RoomPage, ZonePage } from '../features/spaces/pages';
import { RackPage, MyReservationsPage } from '../features/racks/pages';
const cache = new QueryClient();
function Shell({
  actor,
  setActor,
  notice,
}: {
  actor: string;
  setActor: (actor: string) => void;
  notice: string;
}) {
  const me = useApi<Me>('/api/me');
  const isTenant = me.data?.permissions?.includes('reservations:own') ?? false;
  return (
    <>
      <aside className="sidebar">
        <NavLink className="brand" to="/sites">
          <span className="brand-mark">P</span>PYXIS
          <span className="brand-sub">Infrastructure</span>
        </NavLink>
        <p className="nav-label">RADNI PROSTOR</p>
        <nav>
          <NavLink to="/sites">◈ Lokacije</NavLink>
          <NavLink to="/regions">◎ Regioni</NavLink>
          <NavLink to="/my/reservations">▤ Moje rezervacije</NavLink>
        </nav>
        <div className="sidebar-note">
          R1-01 · R1-02 · R1-03
          <br />
          Fizička infrastruktura
          <br />i prostorni kapacitet
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar">
          <span>DATA CENTER OPERATIONS</span>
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
                <option value="infra-admin">Infra administrator</option>
                <option value="operator">Read-only operator</option>
                <option value="technician">Technician</option>
                <option value="tenant-a">Tenant A</option>
                <option value="tenant-b">Tenant B</option>
                <option value="unauthorized">Bez dozvola</option>
              </select>
            </label>
          )}
        </div>
        {__DEVELOPMENT_DEMO__ && (
          <div className="demo-banner">
            Lokalni demo · Simulator identiteta i R1-04 kataloga opreme. Provera napajanja i
            hlađenja nije integrisana.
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
            <Route path="/" element={<Navigate to={isTenant ? '/my/reservations' : '/sites'} />} />
            <Route path="/sites" element={<SitesPage />} />
            <Route path="/sites/:id" element={<SitePage />} />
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
    __DEVELOPMENT_DEMO__ ? (sessionStorage.getItem('pyxis-demo-actor') ?? 'infra-admin') : '',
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
                if (__DEVELOPMENT_DEMO__) sessionStorage.setItem('pyxis-demo-actor', value);
                setActor(value);
              }}
            />
          </BrowserRouter>
        </NotifyContext.Provider>
      </ActorContext.Provider>
    </QueryClientProvider>
  );
}
