import Badge from '../../../components/ui/Badge';
import { getPriceStatusMeta } from './supplierPriceBookUtils';

export function PriceStatusBadge({ status }: { status: string }) {
  const meta = getPriceStatusMeta(status);
  return <Badge status={meta.badgeStatus} label={meta.label} />;
}
