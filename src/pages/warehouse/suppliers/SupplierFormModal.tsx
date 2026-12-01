import type React from 'react';
import { RefreshCw, Users, X } from 'lucide-react';
import Button from '../../../components/ui/Button';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import FormField from '../../../components/ui/FormField';
import Modal from '../../../components/ui/Modal';
import SelectField from '../../../components/ui/SelectField';
import SupplierAttachmentUploader, {
  type StagedAttachment,
  type StagedAttachmentLink,
} from '../../../components/suppliers/SupplierAttachmentUploader';
import SupplierGroupTreePicker from '../../../components/suppliers/SupplierGroupTreePicker';
import {
  parseCreditLimit,
  parseMaxDebtDays,
  restrictVnPhoneInput,
  SUPPLIER_APPROVAL,
  SUPPLIER_LIMITS,
  validateOptionalVietnamPhone,
} from '../../../lib/suppliers/supplierStatus';
import type { SupplierGroupApiDto } from '../../../types/api/supplierDirectoryApi';
import {
  ApprovalStatusBadge,
  MAX_TOTAL_CONTACTS,
  RatingBadge,
  SUPPLIER_CLASSIFICATION_OPTIONS,
  type FormErrors,
  type SupplierFormState,
  type SupplierRow,
} from './SupplierShared';

const SUPPLIER_TYPE_OPTIONS = [
  { value: 'Nhà sản xuất', label: 'Nhà sản xuất (Manufacturer)' },
  { value: 'Nhà phân phối', label: 'Nhà phân phối (Distributor)' },
  { value: 'Đại lý', label: 'Đại lý ủy quyền (Agent / Dealer)' },
  { value: 'Dịch vụ / Gia công', label: 'Dịch vụ / Gia công (Service / Fabrication)' },
  { value: 'Thương mại khác', label: 'Thương mại khác' },
] as const;

const SUPPLIER_SCOPE_OPTIONS = [
  { value: 'Trong nước', label: 'Trong nước (Domestic)' },
  { value: 'Quốc tế', label: 'Quốc tế (International)' },
] as const;

interface SupplierFormModalProps {
  isOpen: boolean;
  editing: SupplierRow | null;
  form: SupplierFormState;
  setForm: React.Dispatch<React.SetStateAction<SupplierFormState>>;
  formErrors: FormErrors;
  setFormErrors: React.Dispatch<React.SetStateAction<FormErrors>>;
  groupOptions: SupplierGroupApiDto[];
  stagedFiles: StagedAttachment[];
  onAddStagedFile: (docType: string, file: File) => void;
  onRemoveStagedFile: (localId: string) => void;
  stagedLinks: StagedAttachmentLink[];
  onAddStagedLink: (docType: string, url: string, title?: string) => void;
  onRemoveStagedLink: (localId: string) => void;
  onAttachmentChanged: () => void;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onFetchNextCode: () => void;
}

export default function SupplierFormModal({
  isOpen,
  editing,
  form,
  setForm,
  formErrors,
  setFormErrors,
  groupOptions,
  stagedFiles,
  onAddStagedFile,
  onRemoveStagedFile,
  stagedLinks,
  onAddStagedLink,
  onRemoveStagedLink,
  onAttachmentChanged,
  isSaving,
  onClose,
  onSubmit,
  onFetchNextCode,
}: SupplierFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'}
      size="xl"
      footer={
        <>
          <Button type="button" variant="outlined" size="sm" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="supplier-settings-form"
            variant="filled"
            size="sm"
            disabled={isSaving}
            loading={isSaving}
          >
            Lưu
          </Button>
        </>
      }
    >
      <form id="supplier-settings-form" className="space-y-3 modal-form-bordered" onSubmit={onSubmit}>
        <FormField label="Mã NCC" error={formErrors.supplierCode}>
          <div className="flex items-center gap-2">
            <input
              className="form-input font-mono flex-1"
              value={form.supplierCode}
              maxLength={SUPPLIER_LIMITS.codeMax}
              disabled={Boolean(editing)}
              readOnly={Boolean(editing)}
              onChange={e => {
                setForm(f => ({ ...f, supplierCode: e.target.value }));
                setFormErrors(prev => ({ ...prev, supplierCode: undefined }));
              }}
              placeholder={editing ? undefined : 'Hệ thống tự cấp hoặc nhập mã quy ước'}
              aria-readonly={Boolean(editing)}
            />
            {!editing && (
              <Button
                type="button"
                variant="outlined"
                size="sm"
                leftIcon={RefreshCw}
                className="shrink-0"
                onClick={onFetchNextCode}
                title="Lấy lại mã gợi ý tiếp theo tự động từ hệ thống"
              >
                Lấy mã gợi ý
              </Button>
            )}
          </div>
          {!editing && (
            <p className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)] mt-1">
              Mã gợi ý tự động bởi hệ thống. Bạn có thể sửa đổi theo mã quy ước riêng của công ty (tối đa 50 ký tự).
            </p>
          )}
        </FormField>
        <FormField label="Tên nhà cung cấp" required error={formErrors.supplierName}>
          <input
            className="form-input"
            value={form.supplierName}
            maxLength={SUPPLIER_LIMITS.nameMax}
            onChange={e => {
              setForm(f => ({ ...f, supplierName: e.target.value }));
              setFormErrors(prev => ({ ...prev, supplierName: undefined }));
            }}
          />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SelectField
            label="Loại hình đối tác"
            value={form.supplierType}
            onChange={supplierType => setForm(f => ({ ...f, supplierType }))}
            options={SUPPLIER_TYPE_OPTIONS}
          />
          <SelectField
            label="Phạm vi hoạt động"
            value={form.scope}
            onChange={scope => setForm(f => ({ ...f, scope }))}
            options={SUPPLIER_SCOPE_OPTIONS}
          />
          <SelectField
            label="Vai trò NCC"
            value={form.classification}
            placeholder="— Chưa phân loại —"
            onChange={classification => setForm(f => ({ ...f, classification }))}
            options={SUPPLIER_CLASSIFICATION_OPTIONS}
          />
        </div>

        <FormField label="Mã số thuế (MST)" error={formErrors.taxCode}>
          <input
            className="form-input font-mono"
            value={form.taxCode}
            maxLength={50}
            onChange={e => {
              setForm(f => ({ ...f, taxCode: e.target.value }));
              setFormErrors(prev => ({ ...prev, taxCode: undefined }));
            }}
            placeholder="VD: 0315986604 hoặc 0100123456-001"
          />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Địa chỉ trụ sở" error={formErrors.headquartersAddress}>
            <input
              className="form-input"
              value={form.headquartersAddress}
              maxLength={500}
              onChange={e => {
                setForm(f => ({ ...f, headquartersAddress: e.target.value }));
                setFormErrors(prev => ({ ...prev, headquartersAddress: undefined }));
              }}
              placeholder="VD: Số 12 Nguyễn Thị Minh Khai, Q.1, TP.HCM"
            />
          </FormField>
          <FormField label="Địa chỉ nhà máy" error={formErrors.factoryAddress}>
            <input
              className="form-input"
              value={form.factoryAddress}
              maxLength={500}
              onChange={e => {
                setForm(f => ({ ...f, factoryAddress: e.target.value }));
                setFormErrors(prev => ({ ...prev, factoryAddress: undefined }));
              }}
              placeholder="VD: KCN VSIP II, Bình Dương"
            />
          </FormField>
        </div>
        {/* Thông tin Người liên hệ chính */}
        <div className="rounded-xl border border-[var(--md-outline-variant)] p-3.5 bg-[var(--md-surface-container-low)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[length:var(--fs-xs)] font-bold uppercase tracking-wider text-[var(--md-on-surface)] flex items-center gap-1.5">
              <Users size={15} className="text-[var(--md-primary)]" />
              Người liên hệ chính (Primary Contact)
            </span>
            <span className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
              Tự động tạo/đồng bộ vào danh mục Liên hệ NCC
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Họ và tên người liên hệ">
              <input
                className="form-input"
                value={form.contactName}
                maxLength={150}
                placeholder="VD: Nguyễn Văn An"
                onChange={e => setForm(f => ({ ...f, contactName: e.target.value }))}
              />
            </FormField>

            <FormField label="Chức vụ / Bộ phận">
              <input
                className="form-input"
                value={form.contactPosition}
                maxLength={150}
                placeholder="VD: Trưởng phòng Kinh doanh"
                onChange={e => setForm(f => ({ ...f, contactPosition: e.target.value }))}
              />
            </FormField>

            <FormField label="Điện thoại liên hệ" error={formErrors.contactPhone}>
              <input
                className="form-input"
                value={form.contactPhone}
                maxLength={10}
                inputMode="numeric"
                autoComplete="tel"
                onChange={e => {
                  const contactPhone = restrictVnPhoneInput(e.target.value);
                  setForm(f => ({ ...f, contactPhone }));
                  setFormErrors(prev => ({ ...prev, contactPhone: undefined }));
                }}
                onBlur={() => {
                  setFormErrors(prev => ({
                    ...prev,
                    contactPhone: validateOptionalVietnamPhone(form.contactPhone) ?? undefined,
                  }));
                }}
                placeholder="0912345678"
              />
            </FormField>

            <FormField label="Email liên hệ">
              <input
                type="email"
                className="form-input"
                value={form.contactEmail}
                maxLength={255}
                placeholder="an.nguyen@supplier.com"
                onChange={e => setForm(f => ({ ...f, contactEmail: e.target.value }))}
              />
            </FormField>
          </div>

          {form.additionalContacts.length > 0 && (
            <div className="space-y-3">
              {form.additionalContacts.map((contact, idx) => {
                const phoneErrorKey = `additionalContactPhone_${idx}` as const;
                return (
                  <div
                    key={idx}
                    className="pt-3 border-t border-[var(--md-outline-variant)] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[length:var(--fs-xs)] font-bold uppercase tracking-wider text-[var(--md-on-surface)] flex items-center gap-1.5">
                        <Users size={15} className="text-[var(--md-primary)]" />
                        Liên hệ bổ sung #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setForm(f => ({
                            ...f,
                            additionalContacts: f.additionalContacts.filter((_, i) => i !== idx),
                          }));
                          setFormErrors(prev => {
                            const next: FormErrors = { ...prev };
                            delete next.additionalContactPhone_0;
                            delete next.additionalContactPhone_1;
                            delete next.additionalContactPhone_2;
                            return next;
                          });
                        }}
                        className="inline-flex items-center justify-center w-6 h-6 rounded-md text-[var(--md-on-surface-variant)] hover:text-[var(--md-error)] hover:bg-[var(--md-error-container)] transition-colors"
                        aria-label={`Xóa liên hệ ${idx + 1}`}
                        title="Xóa liên hệ"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField label="Họ và tên người liên hệ">
                        <input
                          className="form-input"
                          value={contact.fullName}
                          maxLength={150}
                          placeholder="VD: Trần Thị Bình"
                          onChange={e => {
                            const fullName = e.target.value;
                            setForm(f => ({
                              ...f,
                              additionalContacts: f.additionalContacts.map((item, i) =>
                                i === idx ? { ...item, fullName } : item,
                              ),
                            }));
                          }}
                        />
                      </FormField>

                      <FormField label="Chức vụ / Bộ phận">
                        <input
                          className="form-input"
                          value={contact.position}
                          maxLength={150}
                          placeholder="VD: Sale, Giám đốc, Kỹ thuật"
                          onChange={e => {
                            const position = e.target.value;
                            setForm(f => ({
                              ...f,
                              additionalContacts: f.additionalContacts.map((item, i) =>
                                i === idx ? { ...item, position } : item,
                              ),
                            }));
                          }}
                        />
                      </FormField>

                      <FormField label="Điện thoại liên hệ" error={formErrors[phoneErrorKey]}>
                        <input
                          className="form-input"
                          value={contact.phone}
                          maxLength={10}
                          inputMode="numeric"
                          autoComplete="tel"
                          placeholder="0912345678"
                          onChange={e => {
                            const phone = restrictVnPhoneInput(e.target.value);
                            setForm(f => ({
                              ...f,
                              additionalContacts: f.additionalContacts.map((item, i) =>
                                i === idx ? { ...item, phone } : item,
                              ),
                            }));
                            setFormErrors(prev => ({ ...prev, [phoneErrorKey]: undefined }));
                          }}
                          onBlur={() => {
                            setFormErrors(prev => ({
                              ...prev,
                              [phoneErrorKey]:
                                validateOptionalVietnamPhone(contact.phone) ?? undefined,
                            }));
                          }}
                        />
                      </FormField>

                      <FormField label="Email liên hệ">
                        <input
                          type="email"
                          className="form-input"
                          value={contact.email}
                          maxLength={255}
                          placeholder="sale@supplier.com"
                          onChange={e => {
                            const email = e.target.value;
                            setForm(f => ({
                              ...f,
                              additionalContacts: f.additionalContacts.map((item, i) =>
                                i === idx ? { ...item, email } : item,
                              ),
                            }));
                          }}
                        />
                      </FormField>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {1 + form.additionalContacts.length < MAX_TOTAL_CONTACTS && (
            <div className="pt-1">
              <Button
                type="button"
                variant="outlined"
                size="sm"
                onClick={() => {
                  setForm(f => {
                    if (1 + f.additionalContacts.length >= MAX_TOTAL_CONTACTS) return f;
                    return {
                      ...f,
                      additionalContacts: [
                        ...f.additionalContacts,
                        { fullName: '', position: '', phone: '', email: '' },
                      ],
                    };
                  });
                }}
              >
                {`+ Thêm liên hệ / SĐT (${1 + form.additionalContacts.length}/${MAX_TOTAL_CONTACTS})`}
              </Button>
            </div>
          )}
        </div>

        <FormField label="Website">
          <input
            className="form-input"
            value={form.website}
            maxLength={255}
            onChange={e => setForm(f => ({ ...f, website: e.target.value }))}
            placeholder="https://example.com"
          />
        </FormField>

        {/* Hồ sơ Onboarding đính kèm */}
        <SupplierAttachmentUploader
          supplierId={editing?.id}
          initialAttachments={editing?.attachments ?? []}
          stagedFiles={stagedFiles}
          onAddStagedFile={onAddStagedFile}
          onRemoveStagedFile={onRemoveStagedFile}
          stagedLinks={stagedLinks}
          onAddStagedLink={onAddStagedLink}
          onRemoveStagedLink={onRemoveStagedLink}
          onAttachmentChanged={onAttachmentChanged}
        />
        <FormField label="Ghi chú / Link hồ sơ đính kèm" error={formErrors.attachmentNote}>
          <input
            className="form-input"
            value={form.attachmentNote}
            maxLength={1000}
            onChange={e => {
              setForm(f => ({ ...f, attachmentNote: e.target.value }));
              setFormErrors(prev => ({ ...prev, attachmentNote: undefined }));
            }}
            placeholder="VD: Đã có HSNL, GPKD, Catalogue (hoặc link tài liệu)"
          />
        </FormField>
        <FormField label="Hạn công nợ (ngày)" required error={formErrors.maxDebtDays}>
          <input
            type="text"
            inputMode="numeric"
            className="form-input"
            value={form.maxDebtDays}
            onChange={e => {
              const maxDebtDays = e.target.value;
              setForm(f => ({ ...f, maxDebtDays }));
              const parsed = parseMaxDebtDays(maxDebtDays);
              setFormErrors(prev => ({
                ...prev,
                maxDebtDays: parsed.ok ? undefined : parsed.error,
              }));
            }}
            placeholder="0 - 3650"
          />
        </FormField>
        <FormField
          label="Hạn mức công nợ (VNĐ, tùy chọn)"
          error={formErrors.creditLimit}
        >
          <CurrencyInput
            value={form.creditLimit}
            onChange={creditLimit => {
              setForm(f => ({ ...f, creditLimit }));
              const parsed = parseCreditLimit(creditLimit);
              setFormErrors(prev => ({
                ...prev,
                creditLimit: parsed.ok ? undefined : parsed.error,
              }));
            }}
            placeholder="Để trống nếu chưa đặt hạn mức"
          />
        </FormField>
        <FormField label="Trạng thái">
          <div className="flex flex-wrap items-center gap-2">
            <ApprovalStatusBadge status={editing?.approvalStatus ?? SUPPLIER_APPROVAL.New} />
            <span className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)] text-pretty">
              {editing
                ? 'Chỉ sếp duyệt mới đổi trạng thái. Chưa duyệt thì chưa đặt PO được.'
                : 'NCC mới ở trạng thái Mới. Sếp duyệt xong mới đặt hàng được.'}
            </span>
          </div>
        </FormField>
        <FormField label="Hạng">
          <div className="flex flex-wrap items-center gap-2">
            <RatingBadge rating={editing?.rating ?? 'D'} />
            <span className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)] text-pretty">
              Mặc định Hạng D khi tạo. Sau duyệt, hạng tăng/giảm theo phiếu đánh giá PO.
            </span>
          </div>
        </FormField>
        <FormField label="Điều khoản thanh toán" error={formErrors.paymentTerms}>
          <input
            className="form-input"
            value={form.paymentTerms}
            maxLength={SUPPLIER_LIMITS.paymentTermsMax}
            onChange={e => {
              setForm(f => ({ ...f, paymentTerms: e.target.value }));
              setFormErrors(prev => ({ ...prev, paymentTerms: undefined }));
            }}
            placeholder="VD: Thanh toán 30 ngày kể từ ngày nhận đủ chứng từ"
          />
        </FormField>
        <FormField label={`Nhóm ngành hàng (chọn nhiều · đã chọn ${form.groupIds.length})`}>
          <SupplierGroupTreePicker
            groups={groupOptions}
            selectedIds={form.groupIds}
            onChange={groupIds => setForm(prev => ({ ...prev, groupIds }))}
            emptyMessage="Chưa có nhóm ngành hàng. Vào “Nhóm nhà cung cấp” để tạo trước."
          />
        </FormField>
      </form>
    </Modal>
  );
}
