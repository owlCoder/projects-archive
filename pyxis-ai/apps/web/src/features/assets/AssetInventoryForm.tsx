import { useState } from 'react';
import type { AssetDto, AssetUpdateInput } from '../../shared/api/contracts';
import { numberOf, optionalNumber } from '../../shared/forms/values';
import { ActionForm, options } from '../../shared/ui/ActionForm';

export const assetTypes = options('Server', 'GpuServer', 'StorageDevice', 'NetworkDevice', 'Other');

export const zonePurposes = options('IT', 'Network', 'Storage', 'Utilities', 'Mixed');

export function AssetInventoryForm({
  asset,
  disabled,
  onSubmit,
}: {
  asset: AssetDto;
  disabled: boolean;
  onSubmit: (input: AssetUpdateInput) => Promise<unknown>;
}) {
  const [allowedPurposes, setAllowedPurposes] = useState(asset.allowedPurposes);
  return (
    <ActionForm
      collapsible
      title="Podaci opreme"
      submit="Sačuvaj podatke opreme"
      disabled={disabled}
      fields={[
        { name: 'code', label: 'Inventarski kod', value: asset.code },
        { name: 'name', label: 'Naziv opreme', value: asset.name },
        { name: 'type', label: 'Tip opreme', options: assetTypes, value: asset.type },
        {
          name: 'serialNumber',
          label: 'Serijski broj',
          required: false,
          value: asset.serialNumber ?? '',
        },
        {
          name: 'heightU',
          label: 'Visina opreme (U)',
          type: 'number',
          min: 1,
          max: 60,
          step: '1',
          value: String(asset.heightU),
        },
        {
          name: 'weightKg',
          label: 'Masa opreme (kg)',
          type: 'number',
          min: 0,
          step: '0.01',
          required: false,
          value: String(asset.weightKg ?? ''),
        },
      ]}
      extraFields={
        <fieldset className="purpose-options">
          <legend>Kompatibilne namene</legend>
          {zonePurposes.map(({ value, label }) => (
            <label key={value}>
              <input
                type="checkbox"
                checked={allowedPurposes.includes(value)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setAllowedPurposes((current) =>
                    checked ? [...current, value] : current.filter((purpose) => purpose !== value),
                  );
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
      }
      onSubmit={(values) => {
        if (!allowedPurposes.length)
          throw new Error('Izaberite najmanje jednu kompatibilnu namenu.');
        return onSubmit({
          asset: {
            code: values.code!,
            name: values.name!,
            type: values.type!,
            serialNumber: values.serialNumber?.trim() || null,
            heightU: numberOf(values, 'heightU'),
            weightKg: optionalNumber(values, 'weightKg'),
            allowedPurposes,
          },
          version: asset.version,
        });
      }}
    />
  );
}
