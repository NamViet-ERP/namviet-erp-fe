import { useSession } from '../auth/AuthProvider';
import { getSessionUser, isSessionAdmin } from '../constants/systemUsers';

/**
 * Returns whether the current session user has Admin privileges.
 * Falls back to `getSessionUser()` when rendered outside `<AuthProvider>` (e.g. isolated unit tests).
 */
export function useIsAdmin(): boolean {
  let authUser: ReturnType<typeof useSession>['user'];
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- called unconditionally first; try/catch only catches missing AuthProvider context in isolated tests
    authUser = useSession().user;
  } catch {
    authUser = undefined;
  }
  return isSessionAdmin(authUser ?? getSessionUser());
}
