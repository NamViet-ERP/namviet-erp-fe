/** Single source of truth — công thức tồn kho Mayzer WMS. */

/** Kho tồn (wh-general) — sổ riêng tách biệt Kho dự án và Kho vật tư phụ. */
export const GENERAL_WAREHOUSE_ID = 'wh-general';
export const GENERAL_WAREHOUSE_LABEL = 'Kho tồn';
export const GENERAL_WAREHOUSE_LABEL_LOWER = 'kho tồn';

/** Kho vật tư phụ (wh-factory) — sổ riêng tách biệt Kho tồn và Kho dự án. */
export const FACTORY_WAREHOUSE_ID = 'wh-factory';
export const FACTORY_WAREHOUSE_LABEL = 'Kho vật tư phụ';
export const FACTORY_WAREHOUSE_FULL_LABEL = 'Kho vật tư phụ';

/** Kho tổng = tổng hợp 3 sổ (Kho tồn + Kho dự án + Kho vật tư phụ). */
export const COMPANY_TOTAL_WAREHOUSE_LABEL = 'Kho tổng';

/** Cột ma trận: Σ tồn các kho dự án. Không gồm Kho tồn hay Kho vật tư phụ. */
export const PROJECT_STOCK_LABEL = 'Kho dự án';

/** Khả dụng gộp = (Kho tồn − giữ) + Σ khả dụng từng dự án. */
export const COMBINED_AVAILABLE_LABEL = 'Khả dụng gộp';

export const STOCK_FORMULA_LEGEND =
  'Kho tồn, Kho dự án và Kho vật tư phụ là các sổ riêng (Kho tổng = tổng 3 sổ). ' +
  'Nhập mua vào dự án (đã xác nhận thực tế) chỉ cộng Kho dự án, không cộng Kho tồn. ' +
  'Xuất kho dự án: xác nhận thực tế thì trừ Kho dự án. ' +
  `${COMBINED_AVAILABLE_LABEL} = (Kho tồn − giữ) + Σ(tồn Kho dự án − xuất/chuyển kho dự kiến − hàng lỗi chờ duyệt). ` +
  'Tồn dự kiến dự án = tồn Kho dự án + nhập/hoàn trả/chuyển kho dự kiến. ' +
  'Hàng lỗi = tổng số lượng phiếu hàng lỗi chưa từ chối theo mã vật tư. ' +
  'Giá bình quân = WAC từ phiếu nhập đã duyệt trong 12 tháng (theo ngày duyệt).';

export const STOCK_FORMULA_LEGEND_SHORT =
  'Sổ tách biệt (Kho tổng = Kho tồn + Kho dự án + Kho vật tư phụ) · nhập dự án không cộng Kho tồn · khả dụng gộp = Kho tồn còn trống + khả dụng các dự án';
