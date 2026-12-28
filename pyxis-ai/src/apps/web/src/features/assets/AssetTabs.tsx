const tabs = [
  { id: 'lifecycle', label: 'Životni ciklus' },
  { id: 'components', label: 'Komponente' },
  { id: 'rma', label: 'RMA' },
  { id: 'history', label: 'Istorija' },
] as const;

export type AssetTabId = (typeof tabs)[number]['id'];

// Roving tabindex with arrow/Home/End keys, following the WAI-ARIA tabs pattern.
export function AssetTabs({ tab, setTab }: { tab: AssetTabId; setTab: (tab: AssetTabId) => void }) {
  return (
    <div className="tabbar" role="tablist" aria-label="Podaci opreme">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          id={`asset-tab-${t.id}`}
          data-tab={t.id}
          role="tab"
          aria-selected={tab === t.id}
          aria-controls="asset-tab-panel"
          tabIndex={tab === t.id ? 0 : -1}
          onClick={() => setTab(t.id)}
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const next =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? tabs.length - 1
                  : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
            const target = tabs[next];
            if (target) {
              setTab(target.id);
              e.currentTarget.parentElement
                ?.querySelector<HTMLButtonElement>(`[data-tab="${target.id}"]`)
                ?.focus();
            }
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
