/** Shared line-item shape for WMS voucher create forms. */
export interface MaterialQtyLine {
  materialCode: string;
  qty: string;
  notes?: string | null;
}

export interface MaterialQtyPriceLine extends MaterialQtyLine {
  unitPrice: string;
  /** Giữ notes từ phiếu (vd. poItem:{id}) khi sửa — không hiện UI. */
  notes?: string | null;
  /** Tên/đơn vị từ PO preview — hiện khi tạo NK từ PO (không phụ thuộc catalog). */
  materialName?: string;
  unit?: string;
  /** Khối lượng kg/ĐVT (từ PO) — thành tiền = SL × kg × đơn giá khi > 0. */
  kgPerUnit?: number | null;
}

export const emptyQtyLine: MaterialQtyLine = { materialCode: '', qty: '' };

export const emptyQtyPriceLine: MaterialQtyPriceLine = {
  materialCode: '',
  qty: '',
  unitPrice: '',
  notes: undefined,
};

export interface MaterialQtyPhaseLine extends MaterialQtyLine {
  constructionPhase: string;
  purchasePlanLineId?: number | null;
}

export const emptyQtyPhaseLine: MaterialQtyPhaseLine = {
  materialCode: '',
  qty: '',
  constructionPhase: '',
  purchasePlanLineId: null,
};
