export const actorStorageKey = 'pyxis-demo-actor';
export const defaultActor = 'infra-admin';
// Development identities offered by the API's development authentication; unused in production builds.
export const demoActors = [
  { value: defaultActor, label: 'Infra administrator' },
  { value: 'operator', label: 'Read-only operator' },
  { value: 'technician', label: 'Technician' },
  { value: 'tenant-a', label: 'Tenant A' },
  { value: 'tenant-b', label: 'Tenant B' },
  { value: 'unauthorized', label: 'Bez dozvola' },
];
