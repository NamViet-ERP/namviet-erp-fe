import type React from 'react';
import { Download, Upload } from 'lucide-react';

export interface VoucherExcelImportBarProps {
  isDownloadingTemplate: boolean;
  isPending: boolean;
  importDisabled: boolean;
  selectedFileName?: string;
  isImportParsing: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onDownloadTemplate: () => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onImport?: () => void;
  downloadLabel?: string;
  downloadingLabel?: string;
  selectLabel?: string;
  importLabel?: string;
  parsingLabel?: string;
  showImportButton?: boolean;
  accept?: string;
}

export default function VoucherExcelImportBar({
  isDownloadingTemplate,
  isPending,
  importDisabled,
  selectedFileName = '',
  isImportParsing,
  fileInputRef,
  onDownloadTemplate,
  onFileChange,
  onImport,
  downloadLabel = 'Tải mẫu import',
  downloadingLabel = 'Đang tải…',
  selectLabel = 'Chọn file',
  importLabel = 'Import mặt hàng',
  parsingLabel = 'Đang import…',
  showImportButton = true,
  accept = '.xlsx,.xls,.csv',
}: VoucherExcelImportBarProps) {
  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-sm text-xs"
        disabled={isDownloadingTemplate || isPending}
        onClick={onDownloadTemplate}
      >
        <Download size={12} />
        {isDownloadingTemplate ? downloadingLabel : downloadLabel}
      </button>
      <label
        className={`btn btn-outline btn-sm text-xs ${importDisabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
      >
        <Upload size={12} />
        {isImportParsing && !showImportButton ? parsingLabel : selectLabel}
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          className="sr-only"
          disabled={importDisabled}
          onChange={onFileChange}
        />
      </label>
      {selectedFileName ? (
        <span
          className="text-[11px] text-[var(--md-on-surface-variant)] max-w-[140px] truncate"
          title={selectedFileName}
        >
          {selectedFileName}
        </span>
      ) : null}
      {showImportButton && onImport ? (
        <button
          type="button"
          className="btn btn-filled btn-sm text-xs"
          disabled={importDisabled || !selectedFileName}
          onClick={onImport}
        >
          {isImportParsing ? parsingLabel : importLabel}
        </button>
      ) : null}
    </>
  );
}

export interface VoucherExcelParseErrorItem {
  row?: number;
  rowNumber?: number;
  field: string;
  message: string;
}

export function VoucherExcelParseErrorsList({
  errors,
}: {
  errors: VoucherExcelParseErrorItem[];
}) {
  if (errors.length === 0) return null;
  return (
    <ul className="rounded-lg border border-[var(--md-error)]/30 bg-[color-mix(in_srgb,var(--md-error)_6%,transparent)] px-3 py-2 text-[11px] text-[var(--md-error)] space-y-0.5 max-h-28 overflow-y-auto">
      {errors.slice(0, 20).map((err, i) => {
        const rowNum = err.rowNumber ?? err.row ?? 0;
        return (
          <li key={`${rowNum}-${err.field}-${i}`}>
            Dòng {rowNum} · {err.field}: {err.message}
          </li>
        );
      })}
      {errors.length > 20 ? <li>…và {errors.length - 20} lỗi khác</li> : null}
    </ul>
  );
}
