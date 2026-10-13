import { useState } from 'react';
import type { AssetPlacementContract, SuggestionDto } from '../../shared/api/contracts';
import { useCommand } from '../../shared/api/hooks';
import { ActionForm } from '../../shared/ui/ActionForm';
import { Panel } from '../../shared/ui/Layout';
import { assetField } from './assetField';

export function SuggestionsPanel({
  rackId,
  catalog,
  canManage,
}: {
  rackId: string;
  catalog: AssetPlacementContract[] | undefined;
  canManage: boolean;
}) {
  const [suggestions, setSuggestions] = useState<SuggestionDto[]>([]);
  const command = useCommand();
  return (
    <Panel title="Predlozi rasporeda prema težini">
      <p className="empty">
        Deterministička preporuka nižeg centra mase. Predlog prolazi sve provere, ali ne rezerviše
        prostor.
      </p>
      <ActionForm
        collapsible
        title="Izračunavanje predloga"
        submit="Prikaži predloge"
        disabled={!canManage}
        fields={[assetField(catalog)]}
        onSubmit={async (v) => {
          const rows = await command<SuggestionDto[]>(
            `/racks/${rackId}/placement-suggestions?assetId=${v.assetId}`,
            'GET',
          );
          setSuggestions(rows);
        }}
      />
      {suggestions.map((s) => (
        <div className="notice" key={s.startU}>
          <strong>
            U{s.startU}–U{s.startU + s.heightU - 1}
          </strong>
          <span>Centar mase: {s.score.toFixed(2)} U</span>
          <span>{s.reason}</span>
        </div>
      ))}
    </Panel>
  );
}
