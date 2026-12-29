import { formatDateCell } from '../../lib/hrm/formatters';
import { formatCurrency, formatCurrencyFull } from '../../lib/format/currency';

/** Bên mua — khớp mẫu PO Mayzer. */
const BUYER_NAME = 'CÔNG TY TNHH MAYZER';
const BUYER_TAX_CODE = '0315986604';

const COMPANY_LEGAL_NAME = 'MAYZER COMPANY LIMITED';
const COMPANY_ADDRESS =
  'Thửa đất số 139, tờ bản đồ số 4, Đường Nguyễn Văn Siêu, xã Bến Lức, tỉnh Tây Ninh.';
const COMPANY_WEBSITE = 'mayzer.com.vn';
const MAYZER_LOGO_URL = `${import.meta.env.BASE_URL}Mayzer.png`;

export interface PoVoucherLine {
  name: string;
  /** Quy cách / Model (cột Model trên mẫu Excel). */
  model?: string;
  code?: string;
  unit: string;
  qty: number;
  unitPrice: number;
  amount: number;
  expectedDeliveryDate?: string | null;
}

export interface PoVoucherModel {
  code: string;
  supplierName: string;
  /** MST / SĐT / liên hệ NCC nếu có. */
  supplierTaxOrContact?: string;
  projectLabel?: string;
  planCode?: string;
  orderDateLabel: string;
  /** Nhân viên mua hàng (Procurement Staff). */
  procurementStaff?: string;
  salesPerson?: string;
  technician?: string;
  paymentTermsDays?: number;
  paymentDueDateLabel?: string;
  paymentTermsText?: string;
  deliveryText?: string;
  warrantyText?: string;
  note?: string;
  /** Tổng trước VAT (= Subtotal trên mẫu). */
  totalAmount: number;
  /** Tiền VAT theo dòng PO (nếu đã biết). */
  vatAmount?: number;
  /** Tổng cộng sau VAT (nếu đã biết). */
  totalAfterVat?: number;
  /** Tỷ lệ VAT, mặc định 10% như mẫu khi chưa truyền vatAmount. */
  vatRate?: number;
  lines: PoVoucherLine[];
}

function val(v?: string | null, empty = '—') {
  const t = v?.trim();
  return t ? t : empty;
}

function buildDeliveryText(lines: PoVoucherLine[]): string | undefined {
  const dates = lines
    .map(l => l.expectedDeliveryDate)
    .filter((d): d is string => Boolean(d?.trim()))
    .map(d => d.slice(0, 10))
    .sort();
  if (dates.length === 0) return undefined;
  const from = formatDateCell(dates[0]);
  const to = formatDateCell(dates[dates.length - 1]);
  if (!from) return undefined;
  if (from === to) return `Dự kiến ngày ${from}`;
  return `Dự kiến từ ngày ${from} đến ngày ${to}`;
}

/** Phiếu PO in ấn — layout theo mẫu Excel Mayzer (Purchase Order). */
export default function PoVoucherPreview({ model }: { model: PoVoucherModel }) {
  const vatRate = model.vatRate ?? 0.1;
  const subtotal = model.totalAmount;
  const vat = model.vatAmount ?? Math.round(subtotal * vatRate * 100) / 100;
  const grandTotal = model.totalAfterVat ?? (subtotal + vat);
  const vatDisplayPercent = model.vatAmount !== undefined
    ? (subtotal > 0 ? Math.round((vat / subtotal) * 1000) / 10 : 0)
    : Math.round(vatRate * 1000) / 10;
  const hasLines = model.lines.length > 0;

  const paymentTerms = model.paymentTermsText
    ?? (model.paymentTermsDays != null
      ? `${model.paymentTermsDays} ngày${model.paymentDueDateLabel ? ` · Hạn ${formatDateCell(model.paymentDueDateLabel) ?? model.paymentDueDateLabel}` : ''}`
      : undefined);

  const delivery = model.deliveryText ?? buildDeliveryText(model.lines);
  const warranty = model.warrantyText ?? 'Bảo hành 12 tháng sau ngày giao hàng';
  const note = model.note?.trim()
    || 'Tất cả hàng hoá phải đúng xuất xứ, đầy đủ chứng từ';

  return (
    <article className="po-sheet" aria-label="Purchase Order">
      <header className="po-sheet__brand">
        <img
          className="po-sheet__logo"
          src={MAYZER_LOGO_URL}
          alt="Mayzer"
        />
        <div className="po-sheet__brand-text">
          <p className="po-sheet__company">{COMPANY_LEGAL_NAME}</p>
          <p className="po-sheet__addr">
            <strong>Địa chỉ:</strong> {COMPANY_ADDRESS}
          </p>
          <p className="po-sheet__web">
            <strong>Website:</strong> {COMPANY_WEBSITE}
          </p>
        </div>
      </header>
      <div className="po-sheet__brand-rule" aria-hidden />

      <div className="po-sheet__title-block">
        <h1 className="po-sheet__title">PURCHASE ORDER</h1>
        <p className="po-sheet__subtitle">ĐƠN ĐẶT HÀNG</p>
        <div className="po-sheet__meta-strip">
          <span>
            <strong>Mã đơn hàng:</strong> {val(model.code)}
          </span>
          <span className="po-sheet__meta-sep" aria-hidden>|</span>
          <span>
            <strong>Ngày lập:</strong> {val(model.orderDateLabel)}
          </span>
          {model.planCode ? (
            <>
              <span className="po-sheet__meta-sep" aria-hidden>|</span>
              <span>
                <strong>KHMH:</strong> {val(model.planCode)}
              </span>
            </>
          ) : null}
        </div>
      </div>

      <div className="po-sheet__parties">
        <section className="po-sheet__party-card">
          <div className="po-sheet__party-head">BÊN MUA / BUYER</div>
          <div className="po-sheet__party-body">
            <div className="po-sheet__field">
              <span className="po-sheet__label">Đơn vị mua</span>
              <strong className="po-sheet__value">{BUYER_NAME}</strong>
            </div>
            <div className="po-sheet__field">
              <span className="po-sheet__label">Mã số thuế</span>
              <span className="po-sheet__value">{BUYER_TAX_CODE}</span>
            </div>
            {model.projectLabel ? (
              <div className="po-sheet__field">
                <span className="po-sheet__label">Dự án / Kho</span>
                <span className="po-sheet__value">{val(model.projectLabel)}</span>
              </div>
            ) : null}
            <div className="po-sheet__field">
              <span className="po-sheet__label">Phụ trách mua</span>
              <span className="po-sheet__value">{val(model.procurementStaff)}</span>
            </div>
          </div>
        </section>

        <section className="po-sheet__party-card">
          <div className="po-sheet__party-head">BÊN BÁN / SUPPLIER</div>
          <div className="po-sheet__party-body">
            <div className="po-sheet__field">
              <span className="po-sheet__label">Nhà cung cấp</span>
              <strong className="po-sheet__value">{val(model.supplierName)}</strong>
            </div>
            <div className="po-sheet__field">
              <span className="po-sheet__label">Mã số thuế</span>
              <span className="po-sheet__value">{val(model.supplierTaxOrContact)}</span>
            </div>
            <div className="po-sheet__field">
              <span className="po-sheet__label">Kinh doanh</span>
              <span className="po-sheet__value">{val(model.salesPerson)}</span>
            </div>
            <div className="po-sheet__field">
              <span className="po-sheet__label">Kỹ thuật</span>
              <span className="po-sheet__value">{val(model.technician)}</span>
            </div>
          </div>
        </section>
      </div>

      <table className="po-sheet__table">
        <thead>
          <tr>
            <th className="po-sheet__col-no">STT</th>
            <th className="po-sheet__col-desc">Tên hàng hóa / Dịch vụ</th>
            <th className="po-sheet__col-model">Quy cách / Model</th>
            <th className="po-sheet__col-unit">ĐVT</th>
            <th className="po-sheet__col-qty">Số lượng</th>
            <th className="po-sheet__col-price">Đơn giá</th>
            <th className="po-sheet__col-amt">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {hasLines ? (
            model.lines.map((line, i) => (
              <tr key={`${line.name}-${i}`}>
                <td className="po-sheet__center">{i + 1}</td>
                <td className="po-sheet__desc">{line.name}</td>
                <td className="po-sheet__center">{val(line.model, '—')}</td>
                <td className="po-sheet__center">{val(line.unit)}</td>
                <td className="po-sheet__num po-sheet__center">{formatCurrency(line.qty)}</td>
                <td className="po-sheet__num">{formatCurrencyFull(line.unitPrice)}</td>
                <td className="po-sheet__num">{formatCurrencyFull(line.amount)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="po-sheet__center">1</td>
              <td colSpan={5}>—</td>
              <td className="po-sheet__num">—</td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="po-sheet__sum-wrap">
        <table className="po-sheet__sum">
          <tbody>
            <tr>
              <th scope="row">Subtotal (Cộng tiền hàng)</th>
              <td>{formatCurrencyFull(subtotal)}</td>
            </tr>
            <tr>
              <th scope="row">VAT {vatDisplayPercent}%</th>
              <td>{formatCurrencyFull(vat)}</td>
            </tr>
            <tr className="po-sheet__sum-grand">
              <th scope="row">Grand Total (Tổng cộng)</th>
              <td>{formatCurrencyFull(grandTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <section className="po-sheet__terms">
        <div className="po-sheet__terms-title">Điều khoản &amp; Lưu ý</div>
        <div className="po-sheet__terms-list">
          <div className="po-sheet__term-row">
            <span className="po-sheet__term-label">Thời gian giao hàng</span>
            <span className="po-sheet__value">{val(delivery, 'Theo thỏa thuận giữa hai bên')}</span>
          </div>
          <div className="po-sheet__term-row">
            <span className="po-sheet__term-label">Điều khoản thanh toán</span>
            <span className="po-sheet__value">{val(paymentTerms, 'Theo hợp đồng / thỏa thuận')}</span>
          </div>
          <div className="po-sheet__term-row">
            <span className="po-sheet__term-label">Bảo hành</span>
            <span className="po-sheet__value">{warranty}</span>
          </div>
          <div className="po-sheet__term-row">
            <span className="po-sheet__term-label">Lưu ý</span>
            <span className="po-sheet__value">{note}</span>
          </div>
        </div>
      </section>

      <div className="po-sheet__signs">
        <div className="po-sheet__sign">
          <strong>BÊN MUA</strong>
          <span className="po-sheet__sign-hint">(Ký, ghi rõ họ tên và đóng dấu)</span>
          <span className="po-sheet__sign-space" aria-hidden />
          <span className="po-sheet__sign-line" aria-hidden />
        </div>
        <div className="po-sheet__sign">
          <strong>BÊN BÁN</strong>
          <span className="po-sheet__sign-hint">(Ký, ghi rõ họ tên và đóng dấu)</span>
          <span className="po-sheet__sign-space" aria-hidden />
          <span className="po-sheet__sign-line" aria-hidden />
        </div>
      </div>
    </article>
  );
}
