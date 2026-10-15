import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { AssetDetailDto } from '../../shared/api/contracts';
import { useApi } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Header, Loading, Tag } from '../../shared/ui/Layout';
import { AssetTabs, type AssetTabId } from './AssetTabs';
import { ComponentsTab } from './ComponentsTab';
import { HistoryTab } from './HistoryTab';
import { LifecycleTab } from './LifecycleTab';
import { RmaTab } from './RmaTab';

export function AssetPage() {
  const { id } = useParams();
  const [tab, setTab] = useState<AssetTabId>('lifecycle');
  const query = useApi<AssetDetailDto>(id ? `/assets/${id}` : undefined);
  const asset = query.data?.asset;
  const manage = usePermissions().includes(Permissions.assetsManage);
  if (query.error) return <ErrorNotice error={query.error} />;
  if (!asset) return <Loading />;
  const location = query.data?.location;
  return (
    <>
      <nav className="crumbs" aria-label="Putanja opreme">
        <Link to="/assets">Oprema</Link> / {asset.code}
      </nav>
      <Header eyebrow={`${asset.code} / ${asset.type}`} title={asset.name}>
        <Tag>{asset.status}</Tag>
      </Header>
      <div className="table-frame">
        <dl className="asset-facts">
          <div>
            <dt>Serijski broj</dt>
            <dd className="code">{asset.serialNumber ?? 'Nije evidentiran'}</dd>
          </div>
          <div>
            <dt>Fizički profil</dt>
            <dd>
              {asset.heightU}U · {asset.weightKg ?? 'Nepoznata masa'}{' '}
              {asset.weightKg === null ? '' : 'kg'}
            </dd>
          </div>
          <div>
            <dt>Lokacija</dt>
            <dd>
              {location ? (
                <Link to={`/racks/${location.rackId}`}>
                  {location.label} · U{location.startU}–U{location.startU + location.heightU - 1}
                </Link>
              ) : (
                'Van rack-a'
              )}
            </dd>
          </div>
        </dl>
      </div>
      <AssetTabs tab={tab} setTab={setTab} />
      <div role="tabpanel" id="asset-tab-panel" aria-labelledby={`asset-tab-${tab}`}>
        {tab === 'lifecycle' && <LifecycleTab asset={asset} location={location} manage={manage} />}
        {tab === 'components' && <ComponentsTab asset={asset} manage={manage} />}
        {tab === 'rma' && <RmaTab asset={asset} manage={manage} />}
        {tab === 'history' && <HistoryTab assetId={asset.id} />}
      </div>
    </>
  );
}
