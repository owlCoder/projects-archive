import { options } from '../../shared/forms/fields';

export const assetTypes = [
  'Server',
  'GpuServer',
  'StorageDevice',
  'NetworkDevice',
  'Other',
] as const;
export const zonePurposes = ['IT', 'Network', 'Storage', 'Utilities', 'Mixed'] as const;

export const assetTypeOptions = options(...assetTypes);
export const zonePurposeOptions = options(...zonePurposes);
