import { useState } from 'react';
import { showToast } from '../../../components/ui/Toast';
import { useCreateProject, useUpdateProject } from '../../../hooks/useProjects';
import { getApiErrorMessage, getApiFieldErrors } from '../../../lib/apiClient';
import { nextProjectCode } from '../../../lib/cskh/commandCenter';
import { isSystemRoleAccount } from '../../../lib/projectPersonnel';
import { projectsService } from '../../../services/projectsService';
import type { WarehouseProjectApiDto } from '../../../types/wms';
import { parseCurrencyInput } from '../../../utils/currencyInput';

export type ProjectFormState = {
  projectCode: string;
  projectName: string;
  clientName: string;
  pmName: string;
  scMembers: string[];
  startDate: string;
  endDate: string;
  materialBudget: string;
};

const EMPTY_PM_ID = '00000000-0000-0000-0000-000000000000';

export function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function emptyProjectForm(projectCode = ''): ProjectFormState {
  return {
    projectCode,
    projectName: '',
    clientName: '',
    pmName: '',
    scMembers: [],
    startDate: todayIso(),
    endDate: '',
    materialBudget: '1',
  };
}

export function projectToFormState(row: WarehouseProjectApiDto): ProjectFormState {
  const rawPm = row.pmName?.trim() ?? '';
  const pm = isSystemRoleAccount(rawPm) ? '' : rawPm;
  return {
    projectCode: row.projectCode,
    projectName: row.projectName,
    clientName: row.clientName ?? '',
    pmName: pm,
    scMembers: (row.scMembers ?? '')
      .split(',')
      .map(s => s.trim())
      .filter(s => Boolean(s) && s.toLowerCase() !== pm.toLowerCase()),
    startDate: row.startDate?.slice(0, 10) ?? todayIso(),
    endDate: row.endDate?.slice(0, 10) ?? '',
    materialBudget: String(row.materialBudget || 1),
  };
}

export function validateProjectForm(form: ProjectFormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (!form.projectCode.trim()) e.projectCode = 'Nhập mã dự án';
  if (!form.projectName.trim()) e.projectName = 'Nhập tên dự án';
  if (!form.pmName.trim()) e.pmName = 'Nhập PIC / quản lý';
  if (!form.startDate) e.startDate = 'Chọn ngày bắt đầu';
  return e;
}

export function projectStatusLabel(status: string): string {
  if (status === 'Active') return 'Đang triển khai';
  if (status === 'Closed') return 'Đã đóng';
  if (status === 'Transferring') return 'Đang chuyển giao';
  if (status === 'Transferred') return 'Đã chuyển giao';
  return status;
}

export function useOperationsProjectFormModal() {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<WarehouseProjectApiDto | null>(null);
  const [form, setForm] = useState<ProjectFormState>(() => emptyProjectForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [codeHint, setCodeHint] = useState('');

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();
  const pending = createMutation.isPending || updateMutation.isPending;

  const openCreate = (existingCodes: string[] = []) => {
    setEditing(null);
    const currentYear = new Date().getFullYear();
    const fallbackCode = nextProjectCode(existingCodes, currentYear);
    setForm(emptyProjectForm(fallbackCode));
    setErrors({});
    setCodeHint('');
    setShowForm(true);

    void projectsService.getNextCode(currentYear).then(res => {
      if (res?.projectCode) {
        setForm(f => ({ ...f, projectCode: res.projectCode }));
      }
    }).catch(err => {
      console.warn('[useOperationsProjectFormModal] getNextCode failed:', err);
      setCodeHint('Không lấy được mã dự án tự động từ máy chủ, đang dùng mã dự phòng.');
    });
  };

  const openEdit = (row: WarehouseProjectApiDto) => {
    setEditing(row);
    setForm(projectToFormState(row));
    setErrors({});
    setCodeHint('');
    setShowForm(true);
  };

  const handleSave = async () => {
    const clientErrors = validateProjectForm(form);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }
    setErrors({});
    const budget = parseCurrencyInput(form.materialBudget) || 1;
    const scMembersString = form.scMembers.map(s => s.trim()).filter(Boolean).join(', ') || null;
    try {
      if (editing) {
        const nextCode = form.projectCode.trim();
        const newProjectCode = nextCode && nextCode !== editing.projectCode ? nextCode : undefined;
        await updateMutation.mutateAsync({
          code: editing.projectCode,
          body: {
            projectName: form.projectName.trim(),
            pmId: editing.pmId || EMPTY_PM_ID,
            pmName: form.pmName.trim(),
            endDate: form.endDate || null,
            materialBudget: budget,
            status: editing.status as 'Active' | 'Transferring' | 'Transferred' | 'Closed',
            warehouseKeepers: editing.warehouseKeepers ?? [],
            clientName: form.clientName.trim() || null,
            scMembers: scMembersString,
            ...(newProjectCode ? { newProjectCode } : {}),
          },
        });
        showToast('success', `Đã cập nhật dự án ${newProjectCode ?? editing.projectCode}.`);
      } else {
        const created = await createMutation.mutateAsync({
          projectCode: form.projectCode.trim(),
          projectName: form.projectName.trim(),
          projectType: 'Project',
          pmId: EMPTY_PM_ID,
          pmName: form.pmName.trim(),
          startDate: form.startDate,
          endDate: form.endDate || null,
          materialBudget: budget,
          warehouseKeepers: [],
          clientName: form.clientName.trim() || null,
          scMembers: scMembersString,
        });
        showToast(
          'success',
          `Đã tạo dự án ${created.projectCode} - kho dự án đã sẵn sàng trong Kho hàng.`,
        );
      }
      setShowForm(false);
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
      else showToast('error', getApiErrorMessage(err, 'Không lưu được dự án'));
    }
  };

  return {
    showForm,
    editing,
    form,
    errors,
    codeHint,
    pending,
    setShowForm,
    setForm,
    openCreate,
    openEdit,
    handleSave,
  };
}
