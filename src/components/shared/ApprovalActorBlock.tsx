import { formatDateTimeVi } from '../../lib/format/dates';

// eslint-disable-next-line react-refresh/only-export-components
export function getActorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export interface ApprovalActorBlockProps {
  levelLabel?: string;
  name?: string | null;
  at?: string | null;
  align?: 'start' | 'center';
}

export default function ApprovalActorBlock({
  levelLabel,
  name,
  at,
  align = 'start',
}: ApprovalActorBlockProps) {
  const approver = name?.trim() || '';
  const timeText = formatDateTimeVi(at ?? undefined) ?? at?.trim() ?? '';
  if (!approver && !timeText) return null;

  const displayName = approver || '—';
  const tip = [levelLabel, timeText ? `Vào lúc: ${timeText}` : ''].filter(Boolean).join(' · ');

  return (
    <div className={align === 'center' ? 'nv-approval-actor nv-approval-actor--center' : 'nv-approval-actor'}>
      {levelLabel ? (
        <span className="nv-approval-actor__level">{levelLabel}</span>
      ) : null}
      <div className="nv-approval-actor__user">
        <span
          className="nv-approval-actor__avatar"
          data-tip={tip || undefined}
          tabIndex={tip ? 0 : undefined}
          role={tip ? 'img' : undefined}
          aria-label={tip || undefined}
        >
          {getActorInitials(displayName)}
        </span>
        <span className="nv-approval-actor__name" title={displayName}>
          {displayName}
        </span>
      </div>
      {timeText ? <span className="nv-approval-actor__time">{timeText}</span> : null}
    </div>
  );
}
