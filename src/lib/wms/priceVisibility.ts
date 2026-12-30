import { useEffect, useState } from 'react';
import { AUTH_CHANGED_EVENT, getSessionUser } from '../../constants/systemUsers';
import { hasPermission } from '../permissions';

/**
 * Mirror BE PriceVisibility: Admin or roles granted `wms.prices.view` may see unit prices & totals.
 */
export function canViewWmsPrices(permissions?: readonly string[], role?: string): boolean {
  const session = getSessionUser();
  const resolvedRole = (role ?? session?.role ?? '').toLowerCase();
  if (resolvedRole === 'admin') return true;
  return hasPermission(permissions ?? session?.permissions ?? [], 'wms.prices.view');
}

/** Reactive helper — re-renders when session / permissions change. */
export function useCanViewWmsPrices(): boolean {
  const [, setRevision] = useState(0);
  useEffect(() => {
    const onAuthChanged = () => setRevision(v => v + 1);
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
  }, []);
  return canViewWmsPrices();
}
