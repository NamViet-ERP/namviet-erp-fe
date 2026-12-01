import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectImportExcelModal from './ProjectImportExcelModal';
import { projectsService } from '../../../services/projectsService';
import type { ProjectImportPreviewResponseDto } from '../../../types/wms';

vi.mock('../../../services/projectsService', () => ({
  projectsService: {
    downloadImportTemplate: vi.fn(),
    previewImportExcel: vi.fn(),
    importExcel: vi.fn(),
  },
}));

vi.mock('../../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

describe('ProjectImportExcelModal', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('supports template download, file upload preview, sheet switching, overwrite toggle, and confirm import', async () => {
    vi.mocked(projectsService.downloadImportTemplate).mockResolvedValueOnce(undefined);

    const firstSheet: ProjectImportPreviewResponseDto = {
      availableSheets: ['DanhSachDuAn', 'DuAn2026'],
      selectedSheet: 'DanhSachDuAn',
      totalRows: 3,
      validRows: 1,
      existingRows: 1,
      errorRows: 1,
      rows: [
        {
          rowNumber: 2,
          projectCode: 'DA-2026-01',
          projectName: 'Nhà máy Điện mặt trời Ninh Thuận',
          clientName: 'EVN NPT',
          stage: 'Triển khai',
          pmName: 'Nguyễn Văn An',
          startDate: '2026-03-01',
          endDate: '2026-12-31',
          materialBudget: 5000000000,
          note: 'Dự án trọng điểm',
          isValid: true,
          isExisting: false,
        },
        {
          rowNumber: 3,
          projectCode: 'DA-2025-09',
          projectName: 'Trạm biến áp 110kV Long An',
          clientName: 'PC Long An',
          stage: 'Thi công',
          pmName: null,
          startDate: '2025-11-15',
          materialBudget: 2500000000,
          isValid: true,
          isExisting: true,
        },
        {
          rowNumber: 4,
          projectCode: '',
          projectName: 'Dự án thiếu mã',
          startDate: '2026-01-01',
          materialBudget: 0,
          isValid: false,
          isExisting: false,
          error: 'Mã dự án không được để trống',
        },
      ],
    };

    const secondSheet: ProjectImportPreviewResponseDto = {
      availableSheets: ['DanhSachDuAn', 'DuAn2026'],
      selectedSheet: 'DuAn2026',
      totalRows: 1,
      validRows: 1,
      existingRows: 0,
      errorRows: 0,
      rows: [firstSheet.rows[0]!],
    };

    vi.mocked(projectsService.previewImportExcel)
      .mockResolvedValueOnce(firstSheet)
      .mockResolvedValueOnce(secondSheet);

    vi.mocked(projectsService.importExcel).mockResolvedValueOnce({
      importedCount: 1,
      updatedCount: 0,
      skippedCount: 0,
      errors: [],
    });

    const onSuccess = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(createElement(ProjectImportExcelModal, { isOpen: true, onClose, onSuccess }));
    });

    const downloadBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Tải file mẫu Excel'),
    )!;
    await act(async () => {
      downloadBtn.click();
    });
    expect(projectsService.downloadImportTemplate).toHaveBeenCalledTimes(1);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fakeFile = new File(['xlsx'], 'projects.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [fakeFile], writable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();

    expect(projectsService.previewImportExcel).toHaveBeenCalledWith(fakeFile, undefined);
    expect(document.body.textContent).toContain('DA-2026-01');
    expect(document.body.textContent).toContain('Nhà máy Điện mặt trời Ninh Thuận');
    expect(document.body.textContent).toContain('Chưa phân công PM');
    expect(document.body.textContent).toContain('Mã dự án không được để trống');

    const overwriteCheckbox = document.getElementById('project-overwrite-checkbox') as HTMLInputElement;
    expect(overwriteCheckbox).not.toBeNull();
    expect(overwriteCheckbox.checked).toBe(false);

    const sheetSelect = document.querySelector('select') as HTMLSelectElement;
    expect(sheetSelect).not.toBeNull();
    await act(async () => {
      sheetSelect.value = 'DuAn2026';
      sheetSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();
    expect(projectsService.previewImportExcel).toHaveBeenLastCalledWith(fakeFile, 'DuAn2026');

    const confirmBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xác nhận nhập (1 dự án)'),
    )!;
    expect(confirmBtn.disabled).toBe(false);

    await act(async () => {
      confirmBtn.click();
    });
    await flush();

    expect(projectsService.importExcel).toHaveBeenCalledWith(fakeFile, 'DuAn2026', false);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables confirm when only existing rows exist unless overwriteExisting is checked', async () => {
    const existingOnlyPreview: ProjectImportPreviewResponseDto = {
      availableSheets: ['Sheet1'],
      selectedSheet: 'Sheet1',
      totalRows: 1,
      validRows: 0,
      existingRows: 1,
      errorRows: 0,
      rows: [
        {
          rowNumber: 2,
          projectCode: 'DA-EXIST-01',
          projectName: 'Dự án đã tồn tại',
          clientName: 'Công ty Cổ phần Điện lực Miền Nam',
          stage: 'Bảo hành',
          pmName: 'Trần Minh Tuấn',
          startDate: '2025-05-01',
          materialBudget: 1000000000,
          isValid: true,
          isExisting: true,
        },
      ],
    };

    vi.mocked(projectsService.previewImportExcel).mockResolvedValueOnce(existingOnlyPreview);
    vi.mocked(projectsService.importExcel).mockResolvedValueOnce({
      importedCount: 0,
      updatedCount: 1,
      skippedCount: 0,
      errors: [],
    });

    const onSuccess = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(createElement(ProjectImportExcelModal, { isOpen: true, onClose, onSuccess }));
    });

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fakeFile = new File(['xlsx'], 'existing.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [fakeFile], writable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();

    let confirmBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xác nhận nhập'),
    )!;
    expect(confirmBtn.disabled).toBe(true);

    const overwriteCheckbox = document.getElementById('project-overwrite-checkbox') as HTMLInputElement;
    await act(async () => {
      overwriteCheckbox.click();
    });
    await flush();

    confirmBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xác nhận nhập (1 dự án)'),
    )!;
    expect(confirmBtn.disabled).toBe(false);

    await act(async () => {
      confirmBtn.click();
    });
    await flush();

    expect(projectsService.importExcel).toHaveBeenCalledWith(fakeFile, 'Sheet1', true);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
