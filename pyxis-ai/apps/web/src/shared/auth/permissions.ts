// Permission names issued by the API in /api/me. The UI only hides actions; the server enforces them.
export const Permissions = {
  infrastructureRead: 'infrastructure:read',
  infrastructureManage: 'infrastructure:manage',
  zoneRestrictedManage: 'zone:restricted:manage',
  assetsRead: 'assets:read',
  assetsManage: 'assets:manage',
  reservationsOwn: 'reservations:own',
} as const;
