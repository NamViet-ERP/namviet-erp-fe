import type React from 'react';
import { Plus } from 'lucide-react';
import type { ImportParseErrorApiDto } from '../../../types/api/importParseApi';
import VoucherExcelImportBar, {
  VoucherExcelParseErrorsList,
} from '../../../components/warehouse/VoucherExcelImportBar';

export interface ImportCreateExcelImportBarProps {
  isDownloadingTemplate: boolean;
  isPending: boolean;
  importDisabled: boolean;
  selectedFileName: string;
  isImportParsing: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onDownloadTemplate: () => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onImport: () => void;
}

export default function ImportCreateExcelImportBar(props: ImportCreateExcelImportBarProps) {
  return <VoucherExcelImportBar {...props} />;
}

export function ImportCreateItemsToolbar({
  isPoLineMode,
  selectedPoCode,
  selectedPoLineCount,
  showExcelBar,
  excelBar,
  onAddMaterialLine,
  projectCode,
  issueFromGeneralWarehouse = false,
}: {
  isPoLineMode: boolean;
  selectedPoCode: string;
  selectedPoLineCount: number;
  showExcelBar: boolean;
  excelBar: React.ReactNode;
  onAddMaterialLine: () => void;
  projectCode: string;
  issueFromGeneralWarehouse?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div>
        <div className="text-xs font-bold uppercase text-[var(--md-on-surface-variant)]">
          {isPoLineMode ? 'Chọn vật tư dự kiến nhập' : 'Chi tiết vật tư'}
        </div>
        {isPoLineMode && selectedPoCode ? (
          <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
            {selectedPoLineCount > 0
              ? `Đã chọn ${selectedPoLineCount} dòng · tick/bỏ tick và chỉnh SL trước khi lưu`
              : issueFromGeneralWarehouse
                ? 'Tick dòng còn khả dụng trung tâm - hết hàng thì không tăng SL'
                : 'Tick ít nhất một dòng còn SL trên PO'}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-2 flex-wrap justify-end">
        {showExcelBar ? excelBar : null}
        {!isPoLineMode ? (
          <button
            type="button"
            className="btn btn-outline btn-sm text-xs"
            onClick={onAddMaterialLine}
            disabled={!projectCode}
          >
            <Plus size={12} /> Thêm vật tư
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ImportParseErrorsList({ importErrors }: { importErrors: ImportParseErrorApiDto[] }) {
  return <VoucherExcelParseErrorsList errors={importErrors} />;
}
