import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import ExcelImportModalShell from '../../../components/shared/ExcelImportModalShell';
import { showToast } from '../../../components/ui/Toast';
import { useCommitSupplierPriceImport } from '../../../hooks/useSupplierPriceBook';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { foldVietnameseText, matchesVietnameseSearch } from '../../../lib/vietnamese';
import {
  supplierPriceBookService,
  type SupplierPriceImportPreviewResponseDto,
  type SupplierPriceImportPreviewRowDto,
} from '../../../services/supplierPriceBookService';
import { formatEntryUnitPrice, formatShortDate } from './supplierPriceBookHelpers';

interface SupplierPriceImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type FilterTab = 'all' | 'valid' | 'warning' | 'error';

export default function SupplierPriceImportModal({
  isOpen,
  onClose,
  onSuccess,
}: SupplierPriceImportModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<SupplierPriceImportPreviewResponseDto | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [deviationReasons, setDeviationReasons] = useState<Record<number, string>>({});

  const commitMutation = useCommitSupplierPriceImport();

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewData(null);
    setIsPreviewing(false);
    setFilterTab('all');
    setSearch('');
    setDeviationReasons({});
  };

  const handleClose = () => {
    if (commitMutation.isPending) return;
    handleReset();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await supplierPriceBookService.downloadImportTemplate();
      showToast('success', 'Đã tải xuống file Excel mẫu Sổ giá NCC.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể tải file mẫu Sổ giá NCC.'));
    } finally {
      setIsDownloading(false);
    }
  };

  const processFile = async (file: File) => {
    setSelectedFile(file);
    setIsPreviewing(true);
    setPreviewData(null);
    setFilterTab('all');
    setSearch('');
    setDeviationReasons({});

    try {
      const res = await supplierPriceBookService.previewImport(file);
      setPreviewData(res);
      const initialReasons: Record<number, string> = {};
      for (const r of res.rows) {
        if (r.priceDeviationReason) {
          initialReasons[r.rowIndex] = r.priceDeviationReason;
        }
      }
      setDeviationReasons(initialReasons);

      if (res.errorRows > 0) {
        showToast('warning', `Tìm thấy ${res.validRows} dòng hợp lệ và ${res.errorRows} dòng có lỗi.`);
      } else if (res.warningRows > 0) {
        showToast('warning', `Phân tích xong: ${res.validRows} dòng hợp lệ (${res.warningRows} dòng chênh lệch giá >30%).`);
      } else {
        showToast('success', `Phân tích thành công: ${res.validRows} dòng hợp lệ.`);
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể đọc nội dung file Excel Sổ giá NCC.'));
    } finally {
      setIsPreviewing(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (!previewData) return [];
    const q = foldVietnameseText(search);
    return previewData.rows.filter((row: SupplierPriceImportPreviewRowDto) => {
      if (filterTab === 'valid' && !row.isValid) return false;
      if (filterTab === 'warning' && (!row.isValid || !row.hasPriceDeviationWarning)) return false;
      if (filterTab === 'error' && row.isValid) return false;

      if (q) {
        const matched = matchesVietnameseSearch(
          q,
          String(row.rowIndex),
          row.materialCode,
          row.materialName,
          row.supplierCode,
          row.supplierName,
          row.unit,
          row.warningMessage,
          ...(row.errors ?? []),
        );
        if (!matched) return false;
      }
      return true;
    });
  }, [previewData, filterTab, search]);

  const validRows = useMemo(
    () => (previewData?.rows ?? []).filter(r => r.isValid),
    [previewData],
  );

  const missingDeviationReasonCount = useMemo(() => {
    return validRows.filter(r => {
      if (!r.hasPriceDeviationWarning) return false;
      const reason = (deviationReasons[r.rowIndex] ?? r.priceDeviationReason ?? '').trim();
      return !reason;
    }).length;
  }, [validRows, deviationReasons]);

  const handleConfirmImport = async () => {
    if (!previewData || validRows.length === 0) return;
    if (missingDeviationReasonCount > 0) {
      showToast('warning', `Còn ${missingDeviationReasonCount} dòng chênh lệch >30% chưa nhập lý do.`);
      return;
    }

    try {
      const result = await commitMutation.mutateAsync({
        rows: validRows.map(r => ({
          materialCode: r.materialCode,
          supplierId: r.supplierId,
          unit: r.unit,
          kgPerUnit: r.kgPerUnit,
          unitPrice: r.unitPrice,
          currency: r.currency || 'VND',
          vatIncluded: r.vatIncluded,
          vatRate: r.vatRate,
          minQty: r.minQty,
          leadTimeDays: r.leadTimeDays,
          validFrom: r.validFrom ?? new Date().toISOString().slice(0, 10),
          validTo: r.validTo,
          note: r.note,
          priceDeviationReason: (deviationReasons[r.rowIndex] ?? r.priceDeviationReason ?? '').trim() || null,
        })),
      });

      if (result.failedCount > 0 && result.insertedCount === 0) {
        showToast('error', `Import thất bại: ${result.errors.join('; ')}`);
        return;
      }
      showToast(
        'success',
        `Đã import ${result.insertedCount} đơn giá NCC (trạng thái Chờ duyệt).`,
      );
      onSuccess();
      handleClose();
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Import bảng giá NCC thất bại.'));
    }
  };

  return (
    <ExcelImportModalShell
      isOpen={isOpen}
      onClose={handleClose}
      title="Import bảng giá Nhà cung cấp từ Excel"
      subtitle="Hỗ trợ đối chiếu mã vật tư, mã/tên NCC, barem quy đổi (Kg/ĐVT) và cảnh báo tự động khi giá chênh lệch >30%."
      selectedFile={selectedFile}
      onFileSelect={file => void processFile(file)}
      acceptedExtensions={['xlsx', 'xls']}
      acceptAttr=".xlsx,.xls"
      maxFileSizeMb={10}
      isDownloadingTemplate={isDownloading}
      onDownloadTemplate={() => void handleDownloadTemplate()}
      templateHint="(Tải file mẫu chuẩn gồm hướng dẫn & các cột dữ liệu Sổ giá NCC)"
      dropzoneTitle="Kéo thả file Excel (.xlsx, .xls) bảng giá NCC vào đây"
      dropzoneSubtitle="Hỗ trợ tự động xem trước, kiểm tra mã vật tư/NCC và phát hiện chênh lệch giá >30%"
      dropzoneHint="Hoặc bấm vào đây để chọn file từ máy tính (tối đa 10MB)"
      isParsing={isPreviewing}
      parsingTitle="Đang phân tích file Excel và đối chiếu giá hiệu lực…"
      parsingSubtitle="Kiểm tra hợp lệ dữ liệu và tính tỷ lệ chênh lệch giá"
      hasPreview={Boolean(previewData)}
      stats={previewData ? [
        { key: 'total', label: 'Tổng số dòng', value: previewData.totalRows, tone: 'neutral' },
        { key: 'valid', label: 'Hợp lệ', value: previewData.validRows, tone: 'success' },
        { key: 'warning', label: 'Chênh lệch >30%', value: previewData.warningRows, tone: 'warning' },
        { key: 'error', label: 'Có lỗi', value: previewData.errorRows, tone: 'danger' },
      ] : undefined}
      statsColumns={4}
      filterTabs={previewData ? [
        { id: 'all', label: `Tất cả (${previewData.totalRows})`, tone: 'neutral' },
        { id: 'valid', label: `Hợp lệ (${previewData.validRows})`, tone: 'success' },
        { id: 'warning', label: `Cảnh báo >30% (${previewData.warningRows})`, tone: 'warning' },
        { id: 'error', label: `Lỗi (${previewData.errorRows})`, tone: 'danger' },
      ] : undefined}
      activeFilterTab={filterTab}
      onFilterTabChange={tabId => setFilterTab(tabId as FilterTab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Lọc theo dòng, mã/tên vật tư, NCC, lỗi…"
      footerSummary={selectedFile && previewData && previewData.validRows > 0 ? (
        <span>
          Sẽ nạp <strong>{previewData.validRows}</strong> dòng hợp lệ (bỏ qua {previewData.errorRows} dòng lỗi).
          {missingDeviationReasonCount > 0 ? (
            <span className="text-[var(--md-warning)] font-medium ml-1">
              Cần nhập lý do cho {missingDeviationReasonCount} dòng chênh lệch &gt;30%.
            </span>
          ) : null}
        </span>
      ) : (
        <span>Vui lòng chọn file Excel để bắt đầu xem trước.</span>
      )}
      confirmLabel={`Xác nhận Import (${previewData?.validRows ?? 0} dòng)`}
      confirmDisabled={!selectedFile || !previewData || previewData.validRows === 0 || missingDeviationReasonCount > 0}
      isImporting={commitMutation.isPending}
      onConfirm={() => void handleConfirmImport()}
    >
      <div className="border border-[var(--md-outline-variant)] rounded-lg overflow-hidden max-h-[380px] overflow-y-auto">
        <table className="w-full text-left border-collapse text-[length:var(--fs-xs)]">
          <thead className="sticky top-0 z-20 bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] font-semibold border-b border-[var(--md-outline-variant)] shadow-sm">
            <tr>
              <th className="py-2 px-2.5 w-12 text-center">Dòng</th>
              <th className="py-2 px-2.5 w-32 text-center">Trạng thái</th>
              <th className="py-2 px-2.5">Vật tư</th>
              <th className="py-2 px-2.5">Nhà cung cấp</th>
              <th className="py-2 px-2.5 w-24">ĐVT / Barem</th>
              <th className="py-2 px-2.5 w-32 text-right">Đơn giá</th>
              <th className="py-2 px-2.5 w-32">Hiệu lực</th>
              <th className="py-2 px-2.5 w-48">Lý do chênh lệch (&gt;30%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                  Không có dòng dữ liệu nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredItems.map(r => {
                const { main, perKgLabel } = formatEntryUnitPrice({
                  unitPrice: r.unitPrice,
                  currency: r.currency || 'VND',
                  kgPerUnit: r.kgPerUnit,
                });
                const reasonVal = deviationReasons[r.rowIndex] ?? r.priceDeviationReason ?? '';
                return (
                  <tr
                    key={`${r.rowIndex}-${r.materialCode}`}
                    className={`hover:bg-[var(--md-surface-container-lowest)] transition-colors ${
                      !r.isValid
                        ? 'bg-[var(--tint-error-soft)]'
                        : r.hasPriceDeviationWarning
                          ? 'bg-[var(--tint-warning-soft)]'
                          : ''
                    }`}
                  >
                    <td className="py-2 px-2.5 text-center font-mono text-[var(--md-on-surface-variant)]">
                      {r.rowIndex}
                    </td>
                    <td className="py-2 px-2.5 text-center">
                      {!r.isValid ? (
                        <span
                          className="inline-flex items-center gap-1 text-[length:var(--fs-micro)] font-medium text-[var(--md-on-error-container)] bg-[var(--md-error-container)] px-2 py-0.5 rounded-full"
                          title={r.errors.join('; ')}
                        >
                          <XCircle size={12} className="shrink-0" />
                          <span>Lỗi</span>
                        </span>
                      ) : r.hasPriceDeviationWarning ? (
                        <span
                          className="inline-flex items-center gap-1 text-[length:var(--fs-micro)] font-medium text-[var(--md-on-warning-container)] bg-[var(--md-warning-container)] px-2 py-0.5 rounded-full"
                          title={r.warningMessage || 'Chênh lệch >30%'}
                        >
                          <AlertTriangle size={12} className="shrink-0" />
                          <span>Chênh {r.deviationPct != null ? `${r.deviationPct}%` : '>30%'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[length:var(--fs-micro)] font-medium text-[var(--md-on-success-container)] bg-[var(--md-success-container)] px-2 py-0.5 rounded-full">
                          <CheckCircle2 size={12} className="shrink-0" />
                          <span>Hợp lệ</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2.5">
                      <div className="font-mono font-medium text-[var(--md-on-surface)]">{r.materialCode}</div>
                      {r.materialName ? (
                        <div className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)] line-clamp-1">
                          {r.materialName}
                        </div>
                      ) : null}
                      {!r.isValid && r.errors.length > 0 ? (
                        <div className="text-[length:var(--fs-micro)] text-[var(--md-error)] mt-0.5">
                          {r.errors.join('; ')}
                        </div>
                      ) : null}
                      {r.isValid && r.hasPriceDeviationWarning && r.warningMessage ? (
                        <div className="text-[length:var(--fs-micro)] text-[var(--md-warning)] mt-0.5">
                          {r.warningMessage}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 px-2.5">
                      {r.supplierName ? (
                        <div>
                          <div className="font-medium text-[var(--md-on-surface)]">{r.supplierName}</div>
                          {r.supplierCode ? (
                            <div className="text-[length:var(--fs-micro)] font-mono text-[var(--md-on-surface-variant)]">
                              {r.supplierCode}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[var(--md-on-surface-variant)] italic">Tham chiếu chung</span>
                      )}
                    </td>
                    <td className="py-2 px-2.5">
                      <div>{r.unit || '—'}</div>
                      {r.kgPerUnit ? (
                        <div className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
                          {r.kgPerUnit} kg/{r.unit}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono">
                      <div className="font-semibold text-[var(--md-on-surface)]">{main}</div>
                      {perKgLabel ? (
                        <div className="text-[length:var(--fs-micro)] text-[var(--md-primary)]">{perKgLabel}</div>
                      ) : null}
                    </td>
                    <td className="py-2 px-2.5 text-[var(--md-on-surface-variant)]">
                      <div>{formatShortDate(r.validFrom)}</div>
                      {r.validTo ? (
                        <div className="text-[length:var(--fs-micro)]">→ {formatShortDate(r.validTo)}</div>
                      ) : null}
                    </td>
                    <td className="py-2 px-2.5">
                      {r.isValid && r.hasPriceDeviationWarning ? (
                        <input
                          type="text"
                          className="form-input py-1 px-2 text-[length:var(--fs-xs)]"
                          value={reasonVal}
                          onChange={e =>
                            setDeviationReasons(prev => ({ ...prev, [r.rowIndex]: e.target.value }))
                          }
                          placeholder="Nhập lý do chênh >30%…"
                        />
                      ) : (
                        <span className="text-[var(--md-on-surface-variant)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </ExcelImportModalShell>
  );
}
