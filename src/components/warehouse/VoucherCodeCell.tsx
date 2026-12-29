import type { MouseEvent, ReactNode } from 'react';
import EntityCodeLink from '../ui/EntityCodeLink';
import { formatDateTimeVi } from '../../lib/hrm/formatters';
import { getVoucherCreatedAt } from '../../lib/wms/voucherDateUtils';

interface VoucherCodeCellProps {
  code: string;
  voucher: {
    createdAt?: string | null;
    date?: string | null;
    createdBy?: string | null;
  };
  showCreator?: boolean;
  codeBadge?: ReactNode;
  subline?: ReactNode;
  fallbackTimeLabel?: string;
  align?: 'start' | 'center';
  onCodeClick?: (e: MouseEvent) => void;
  to?: string;
}

export default function VoucherCodeCell({
  code,
  voucher,
  showCreator = true,
  codeBadge,
  subline,
  fallbackTimeLabel,
  align = 'start',
  onCodeClick,
  to,
}: VoucherCodeCellProps) {
  const created = getVoucherCreatedAt({
    createdAt: voucher.createdAt ?? undefined,
    date: voucher.date ?? undefined,
  });
  const createdLabel =
    (created ? formatDateTimeVi(created.toISOString()) : undefined)
    || fallbackTimeLabel?.trim()
    || undefined;
  const creator = voucher.createdBy?.trim();
  const clickable = Boolean(to || onCodeClick);

  return (
    <div className={align === 'center' ? 'nv-code-cell nv-code-cell--center' : 'nv-code-cell'}>
      <div className="nv-code-cell__main">
        {clickable ? (
          <EntityCodeLink code={code} to={to} onClick={onCodeClick} className="whitespace-nowrap" />
        ) : (
          <span className="entity-code whitespace-nowrap">{code}</span>
        )}
        {codeBadge}
      </div>
      {subline}
      {showCreator && creator && creator !== 'USER' && (
        <div className="nv-code-cell__creator" title={creator}>
          {creator}
        </div>
      )}
      {createdLabel && (
        <div className="nv-code-cell__time">{createdLabel}</div>
      )}
    </div>
  );
}
