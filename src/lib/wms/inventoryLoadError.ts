import { ApiError, getApiErrorMessage } from '../apiClient';

const FORBIDDEN_INVENTORY_LOAD_MESSAGE =
  'Không có quyền tải danh mục vật tư hoặc tồn kho dự án (403). Vui lòng kiểm tra phân quyền.';
const FALLBACK_INVENTORY_LOAD_MESSAGE =
  'Không thể tải danh mục vật tư hoặc tồn kho dự án. Vui lòng thử lại.';

function isForbiddenError(err: unknown): boolean {
  return (
    (err instanceof ApiError && err.status === 403)
    || (typeof err === 'object' && err !== null && 'status' in err && (err as { status?: unknown }).status === 403)
  );
}

/** Format user-facing error banner message when materials catalog or project inventory fails to load. */
export function getInventoryLoadErrorMessage(
  isMaterialsError: boolean,
  materialsError: unknown,
  isInventoryError: boolean,
  inventoryError: unknown,
): string | null {
  if (!isMaterialsError && !isInventoryError) return null;
  const activeErrors = [
    isMaterialsError ? materialsError : null,
    isInventoryError ? inventoryError : null,
  ];
  if (activeErrors.some(isForbiddenError)) {
    return FORBIDDEN_INVENTORY_LOAD_MESSAGE;
  }
  return getApiErrorMessage(
    isMaterialsError ? materialsError : inventoryError,
    FALLBACK_INVENTORY_LOAD_MESSAGE,
  );
}
