import { showToast } from '../components/ui/Toast';
import { getApiErrorMeta } from './apiClient';
import { UI_ERROR } from './uiMessages';

/** Display an error toast enriched with server diagnostic metadata (`traceId`, `errorCode`, `hint`, `path`). */
export function showApiErrorToast(err: unknown, fallback: string = UI_ERROR.generic): void {
  const { message, errorCode, traceId, hint, path } = getApiErrorMeta(err, fallback);
  const hasDiagnosticMeta = Boolean(errorCode || traceId || hint || path);
  showToast(
    'error',
    message,
    '',
    undefined,
    hasDiagnosticMeta
      ? {
          ...(errorCode ? { errorCode } : {}),
          ...(traceId ? { traceId } : {}),
          ...(hint ? { hint } : {}),
          ...(path ? { path } : {}),
        }
      : undefined,
  );
}
