import { Navigate, Route, Routes } from 'react-router';
import type { ActorDto } from '../shared/api/contracts';
import { useApi } from '../shared/api/hooks';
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

export function AppRoutes() {
  const me = useApi<ActorDto>('/api/me');
  const isTenant = me.data?.permissions?.includes(Permissions.reservationsOwn) ?? false;
  return (
    <>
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
    </>
  );
}
