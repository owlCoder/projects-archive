// Permission names issued by the API in /api/me. The UI only hides actions; the server enforces them.
export const Permissions = {
  infrastructureManage: 'infrastructure:manage',
  zoneRestrictedManage: 'zone:restricted:manage',
  assetsManage: 'assets:manage',
  reservationsOwn: 'reservations:own',
} as const;
