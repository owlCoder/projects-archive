import { useQueryClient } from '@tanstack/react-query';
import { NavLink } from 'react-router';
import { AppRoutes } from './AppRoutes';
import { demoActors } from './development';

export function AppShell({
  actor,
  setActor,
  notice,
}: {
  actor: string;
  setActor: (actor: string) => void;
  notice: string;
}) {
  const cache = useQueryClient();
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
          <AppRoutes />
        </main>
      </div>
    </>
  );
}
