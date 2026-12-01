import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import ExcelImportModalShell from '../../../components/shared/ExcelImportModalShell';
import { showToast } from '../../../components/ui/Toast';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { projectsService } from '../../../services/projectsService';
import type {
  ProjectImportPreviewResponseDto,
  ProjectImportRowPreviewDto,
} from '../../../types/wms';

interface ProjectImportExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type FilterTab = 'all' | 'valid' | 'existing' | 'error';

export default function ProjectImportExcelModal({
  isOpen,
  onClose,
  onSuccess,
}: ProjectImportExcelModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [previewData, setPreviewData] = useState<ProjectImportPreviewResponseDto | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  const handleReset = () => {
    setSelectedFile(null);
    setSelectedSheet('');
    setPreviewData(null);
    setParseError(null);
    setIsPreviewing(false);
    setIsImporting(false);
    setOverwriteExisting(false);
    setFilterTab('all');
    setSearch('');
  };

  const handleClose = () => {
    if (isImporting) return;
    handleReset();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await projectsService.downloadImportTemplate();
      showToast('success', 'Đã tải xuống file Excel mẫu dự án.');
    } catch (err: unknown) {
      showToast('error', getApiErrorMessage(err, 'Không thể tải file mẫu dự án.'));
    } finally {
      setIsDownloading(false);
    }
  };

  const processFile = async (file: File, targetSheet?: string) => {
    setSelectedFile(file);
    setIsPreviewing(true);
    setParseError(null);
    setPreviewData(null);
    setFilterTab('all');
    setSearch('');

    try {
      const res = await projectsService.previewImportExcel(file, targetSheet);
      setPreviewData(res);
      setSelectedSheet(res.selectedSheet || targetSheet || '');
      if (res.errorRows > 0) {
        showToast(
          'warning',
          `Tìm thấy ${res.validRows} dự án mới, ${res.existingRows} dự án đã tồn tại và ${res.errorRows} dòng có lỗi.`,
        );
      } else {
        showToast(
          'success',
          `Phân tích thành công: ${res.validRows} dự án hợp lệ (${res.existingRows} đã tồn tại).`,
        );
      }
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Không thể đọc nội dung file Excel dự án.');
      setParseError(msg);
      showToast('error', msg);
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleSheetChange = (newSheet: string) => {
    setSelectedSheet(newSheet);
    if (selectedFile) {
      void processFile(selectedFile, newSheet);
    }
  };

  const filteredItems = useMemo(() => {
    if (!previewData) return [];
    return previewData.rows.filter((row: ProjectImportRowPreviewDto) => {
      if (filterTab === 'valid' && (!row.isValid || row.isExisting)) return false;
      if (filterTab === 'existing' && (!row.isValid || !row.isExisting)) return false;
      if (filterTab === 'error' && row.isValid) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchRow =
          String(row.rowNumber) === q || `dòng ${row.rowNumber}`.toLowerCase().includes(q);
        const matchCode = row.projectCode?.toLowerCase().includes(q);
        const matchName = row.projectName?.toLowerCase().includes(q);
        const matchClient = row.clientName?.toLowerCase().includes(q);
        const matchStage = row.stage?.toLowerCase().includes(q);
        const matchPm = row.pmName?.toLowerCase().includes(q);
        const matchError = row.error?.toLowerCase().includes(q);
        if (
          !matchRow &&
          !matchCode &&
          !matchName &&
          !matchClient &&
          !matchStage &&
          !matchPm &&
          !matchError
        ) {
          return false;
        }
      }

      return true;
    });
  }, [previewData, filterTab, search]);

  const processableCount = previewData
    ? previewData.validRows + (overwriteExisting ? previewData.existingRows : 0)
    : 0;

  const confirmDisabled =
    !selectedFile ||
    !previewData ||
    (previewData.validRows === 0 && (!overwriteExisting || previewData.existingRows === 0));

  const handleConfirmImport = async () => {
    if (!selectedFile || confirmDisabled) return;
    setIsImporting(true);
    try {
      const res = await projectsService.importExcel(
        selectedFile,
        selectedSheet || undefined,
        overwriteExisting,
      );
      if (res.errors && res.errors.length > 0 && res.importedCount === 0 && res.updatedCount === 0) {
        showToast('error', `Nhập thất bại: ${res.errors.join('; ')}`);
        return;
      }
      showToast(
        'success',
        `Nhập dự án thành công! Thêm mới: ${res.importedCount}, Cập nhật: ${res.updatedCount}.`,
      );
      onSuccess();
      handleClose();
    } catch (err: unknown) {
      showToast('error', getApiErrorMessage(err, 'Nhập danh sách dự án thất bại.'));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <ExcelImportModalShell
      isOpen={isOpen}
      onClose={handleClose}
      title="Nhập danh sách dự án từ file Excel"
      subtitle="Tải file mẫu chuẩn hoặc chọn file Excel (.xlsx, .xls) để tự động kiểm tra mã dự án, giai đoạn, chỉ huy trưởng và ngân sách vật tư."
      selectedFile={selectedFile}
      onFileSelect={file => {
        setSelectedSheet('');
        void processFile(file);
      }}
      acceptedExtensions={['xlsx', 'xls']}
      acceptAttr=".xlsx,.xls"
      maxFileSizeMb={10}
      isDownloadingTemplate={isDownloading}
      onDownloadTemplate={() => void handleDownloadTemplate()}
      templateHint="(Gồm các cột: Mã dự án, Tên dự án, Khách hàng, Giai đoạn, PM / Phụ trách, Ngày bắt đầu, Ngày kết thúc, Ngân sách vật tư, Ghi chú)"
      dropzoneTitle="Kéo thả file Excel (.xlsx, .xls) danh sách dự án vào đây"
      dropzoneSubtitle="Tự động đối soát mã dự án trùng lặp, ngày triển khai và thông tin khách hàng"
      dropzoneHint="Hoặc bấm vào đây để duyệt file từ máy tính (tối đa 10MB)"
      isParsing={isPreviewing}
      parsingTitle="Đang phân tích và đối soát dữ liệu dự án với CSDL…"
      parsingSubtitle="Kiểm tra mã dự án, ngày bắt đầu và tính hợp lệ từng dòng"
      parseError={parseError}
      hasPreview={Boolean(previewData)}
      availableSheets={previewData?.availableSheets}
      selectedSheet={selectedSheet || previewData?.selectedSheet}
      onSheetChange={handleSheetChange}
      stats={
        previewData
          ? [
              { key: 'total', label: 'Tổng số dòng', value: previewData.totalRows, tone: 'neutral' },
              { key: 'valid', label: 'Hợp lệ (mới)', value: previewData.validRows, tone: 'success' },
              {
                key: 'existing',
                label: 'Đã tồn tại',
                value: previewData.existingRows,
                tone: 'warning',
              },
              { key: 'error', label: 'Có lỗi', value: previewData.errorRows, tone: 'danger' },
            ]
          : undefined
      }
      statsColumns={4}
      overwriteOption={
        previewData
          ? {
              id: 'project-overwrite-checkbox',
              checked: overwriteExisting,
              onChange: setOverwriteExisting,
              label: 'Cập nhật thông tin nếu mã dự án đã tồn tại',
              hint: '(Mặc định: bỏ qua các mã dự án đã có trên hệ thống)',
            }
          : undefined
      }
      filterTabs={
        previewData
          ? [
              { id: 'all', label: `Tất cả (${previewData.totalRows})`, tone: 'neutral' },
              {
                id: 'valid',
                label: `Hợp lệ (mới) (${previewData.validRows})`,
                tone: 'success',
                icon: <CheckCircle2 size={13} className="shrink-0" />,
              },
              {
                id: 'existing',
                label: `Đã tồn tại (${previewData.existingRows})`,
                tone: 'warning',
                icon: <AlertTriangle size={13} className="shrink-0" />,
              },
              {
                id: 'error',
                label: `Có lỗi (${previewData.errorRows})`,
                tone: 'danger',
                icon: <XCircle size={13} className="shrink-0" />,
              },
            ]
          : undefined
      }
      activeFilterTab={filterTab}
      onFilterTabChange={tabId => setFilterTab(tabId as FilterTab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Lọc theo STT, mã DA, tên dự án, khách hàng, giai đoạn, PM, lỗi..."
      footerSummary={
        selectedFile && previewData && processableCount > 0 ? (
          <span>
            Sheet: <strong>{selectedSheet || previewData.selectedSheet}</strong> — Sẽ xử lý{' '}
            <strong>{processableCount}</strong> dự án (
            {overwriteExisting
              ? `thêm mới ${previewData.validRows}, cập nhật ${previewData.existingRows}`
              : `thêm mới ${previewData.validRows}, bỏ qua ${previewData.existingRows} mã đã tồn tại`}
            ).
          </span>
        ) : (
          <span>Vui lòng chọn file Excel hợp lệ để bắt đầu xem trước.</span>
        )
      }
      confirmLabel={`Xác nhận nhập (${processableCount} dự án)`}
      confirmingLabel="Đang nhập dữ liệu..."
      confirmDisabled={confirmDisabled}
      isImporting={isImporting}
      onConfirm={() => void handleConfirmImport()}
    >
      <div className="border border-[var(--md-outline-variant)] rounded-lg overflow-hidden max-h-[380px] overflow-y-auto">
        <table className="w-full text-left border-collapse text-[length:var(--fs-xs)]">
          <thead className="sticky top-0 z-20 bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] font-semibold border-b border-[var(--md-outline-variant)] shadow-sm">
            <tr>
              <th className="py-2 px-2.5 w-14 text-center">STT</th>
              <th className="py-2 px-2.5 w-28 text-center">Trạng thái</th>
              <th className="py-2 px-2.5 w-32">Mã dự án</th>
              <th className="py-2 px-2.5">Tên dự án</th>
              <th className="py-2 px-2.5 w-32">Giai đoạn</th>
              <th className="py-2 px-2.5 w-36">PM / Phụ trách</th>
              <th className="py-2 px-2.5 w-28">Ngày bắt đầu</th>
              <th className="py-2 px-2.5">Khách hàng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
            {filteredItems.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="py-8 text-center text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]"
                >
                  Không có dòng dữ liệu nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredItems.map((row: ProjectImportRowPreviewDto) => (
                <tr
                  key={`${row.rowNumber}-${row.projectCode}`}
                  className={`hover:bg-[var(--md-surface-container-lowest)] transition-colors ${
                    !row.isValid
                      ? 'bg-[var(--tint-error-soft)]'
                      : row.isExisting
                        ? 'bg-[var(--tint-warning-soft)]'
                        : ''
                  }`}
                >
                  <td className="py-2 px-2.5 text-center font-mono text-[var(--md-on-surface-variant)]">
                    {row.rowNumber}
                  </td>
                  <td className="py-2 px-2.5 text-center">
                    {!row.isValid ? (
                      <span
                        className="inline-flex items-center gap-1 text-[length:var(--fs-micro)] font-medium text-[var(--md-on-error-container)] bg-[var(--md-error-container)] px-2 py-0.5 rounded-full cursor-help whitespace-nowrap"
                        title={row.error || 'Lỗi dữ liệu'}
                      >
                        <XCircle size={12} className="shrink-0" />
                        <span>Lỗi</span>
                      </span>
                    ) : row.isExisting ? (
                      <span
                        className="inline-flex items-center gap-1 text-[length:var(--fs-micro)] font-medium text-[var(--md-on-warning-container)] bg-[var(--md-warning-container)] px-2 py-0.5 rounded-full whitespace-nowrap"
                        title={row.error || 'Mã dự án đã tồn tại trên hệ thống'}
                      >
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>Đã tồn tại</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[length:var(--fs-micro)] font-medium text-[var(--md-on-success-container)] bg-[var(--md-success-container)] px-2 py-0.5 rounded-full whitespace-nowrap">
                        <CheckCircle2 size={12} className="shrink-0" />
                        <span>Hợp lệ</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2.5 font-mono text-[var(--md-on-surface)]">
                    {row.projectCode || <span className="italic text-[var(--md-on-surface-variant)]">—</span>}
                  </td>
                  <td className="py-2 px-2.5">
                    <div className="font-medium text-[var(--md-on-surface)]">
                      {row.projectName || '—'}
                    </div>
                    {!row.isValid && row.error ? (
                      <p className="text-[length:var(--fs-micro)] mt-0.5 text-[var(--md-error)]">
                        ⚠ {row.error}
                      </p>
                    ) : null}
                  </td>
                  <td className="py-2 px-2.5 text-[var(--md-on-surface)]">
                    {row.stage || '—'}
                  </td>
                  <td className="py-2 px-2.5 text-[var(--md-on-surface)]">
                    {row.pmName ? (
                      row.pmName
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[length:var(--fs-micro)] font-medium bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)] whitespace-nowrap">
                        Chưa phân công PM
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2.5 font-mono text-[var(--md-on-surface)] whitespace-nowrap">
                    {row.startDate || '—'}
                  </td>
                  <td className="py-2 px-2.5 text-[var(--md-on-surface)]">
                    {row.clientName || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </ExcelImportModalShell>
  );
}
