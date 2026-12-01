import { apiClient } from '../lib/apiClient';
import type { ClearAllResultDto } from '../types/wms';
import type {
  PriceBookCategoryRowApiDto,
  PriceBookEstimateRowApiDto,
  PriceBookItemApiDto,
  PriceBookItemDetailApiDto,
  PriceBookMarginRowApiDto,
  PriceBookMatrixApiDto,
  PurchaseItemEstimatePriceApiDto,
  UpsertPurchaseItemEstimatePriceRequest,
  UpsertPurchaseSellPriceRequest,
} from '../types/api/purchasingApi';

const ENDPOINT = '/api/purchasing/price-book';

export const purchasePriceBookService = {
  items(search?: string, categoryId?: number, fromDate?: string, toDate?: string) {
    return apiClient.get<PriceBookItemApiDto[]>(`${ENDPOINT}/items`, {
      search: search || undefined,
      categoryId,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    });
  },

  item(code: string) {
    return apiClient.get<PriceBookItemDetailApiDto>(
      `${ENDPOINT}/items/${encodeURIComponent(code)}`,
    );
  },

  matrix(categoryId: number) {
    return apiClient.get<PriceBookMatrixApiDto>(`${ENDPOINT}/matrix`, { categoryId });
  },

  categories() {
    return apiClient.get<PriceBookCategoryRowApiDto[]>(`${ENDPOINT}/categories`);
  },

  margins() {
    return apiClient.get<PriceBookMarginRowApiDto[]>(`${ENDPOINT}/margins`);
  },

  upsertSellPrice(body: UpsertPurchaseSellPriceRequest) {
    return apiClient.post(`${ENDPOINT}/sell-prices`, body);
  },

  estimates() {
    return apiClient.get<PriceBookEstimateRowApiDto[]>(`${ENDPOINT}/estimates`);
  },

  upsertEstimatePrice(body: UpsertPurchaseItemEstimatePriceRequest) {
    return apiClient.post<PurchaseItemEstimatePriceApiDto>(`${ENDPOINT}/estimate-prices`, body);
  },

  clearAll(): Promise<ClearAllResultDto> {
    return apiClient.delete<ClearAllResultDto>(`${ENDPOINT}/clear-all`);
  },
};
