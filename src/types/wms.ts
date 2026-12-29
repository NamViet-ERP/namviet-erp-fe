/**
 * WMS master-data + stock wire types — OpenAPI aliases.
 * Regenerate: `npm run api:sync` (BE must be up).
 */
import type { components } from './generated/openapi';

type Schemas = components['schemas'];

export type MaterialCategoryApiDto = Schemas['MaterialCategoryDto'];
export type MaterialCategoryPathApiDto = Schemas['MaterialCategoryPathDto'];
export type MaterialApiDto = Schemas['MaterialDto'] & {
  origin?: string | null;
  imageUrl?: string | null;
};
export interface ClearAllMaterialsResultDto {
  totalProcessed: number;
  hardDeleted: number;
  softDeleted: number;
  message: string;
}

export interface ClearAllResultDto {
  totalProcessed?: number;
  hardDeleted?: number;
  hardDeletedCount?: number;
  softDeleted?: number;
  softDeletedCount?: number;
  message?: string;
}
export type MaterialUnitApiDto = Schemas['MaterialUnitDto'];
export type MaterialOriginApiDto = {
  id: number;
  name: string;
  region?: string | null;
  sortOrder: number;
  isActive: boolean;
};
export type UpsertMaterialOriginRequest = {
  name: string;
  region?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type MaterialRegionApiDto = {
  id: number;
  name: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
};
export type UpsertMaterialRegionRequest = {
  name: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type MaterialBrandApiDto = {
  id: number;
  name: string;
  country?: string | null;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
};
export type UpsertMaterialBrandRequest = {
  name: string;
  country?: string | null;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type UpsertMaterialRequest = Schemas['UpsertMaterialRequest'] & {
  origin?: string | null;
  imageUrl?: string | null;
};
export type UpsertMaterialCategoryRequest = Schemas['UpsertMaterialCategoryRequest'];
export type UpsertMaterialUnitRequest = Schemas['UpsertMaterialUnitRequest'];

export type ProjectWarehouseKeeperDto = Schemas['ProjectWarehouseKeeperDto'];
/** FE name kept for existing imports; wire schema is ProjectDto. */
export type WarehouseProjectApiDto = Schemas['ProjectDto'] & { stage?: string | null };
export type CreateWarehouseProjectRequest = Schemas['CreateProjectRequest'] & { stage?: string | null };
export type UpdateWarehouseProjectRequest = Schemas['UpdateProjectRequest'] & {
  startDate?: string | null;
  stage?: string | null;
  newProjectCode?: string | null;
};
export type UpdateProjectWarehouseConfigRequest = {
  warehouseKeepers?: ProjectWarehouseKeeperDto[] | null;
  materialBudget?: number | null;
};
/** BE `ProjectInventoryDto` (includes `estimatedQty`, `plannedPurchaseQty`, `remainingToImportQty`, and direct-issue quantities). */
export type WarehouseProjectInventoryApiDto = Schemas['ProjectInventoryDto'] & {
  issuedFromPoQty?: number;
  issuedFromGeneralQty?: number;
};
export type WarehouseProjectLedgerEntryApiDto = Schemas['ProjectLedgerEntryDto'];

export type ProjectConstructionTaskStatus = 'planned' | 'in_progress' | 'completed' | 'late';
export type ProjectConstructionTaskApiDto = Schemas['ProjectConstructionTaskDto'] & {
  wbsCode?: string;
  level?: number;
  parentId?: string | null;
  isGroup?: boolean;
  department?: string | null;
  statusLabel?: string | null;
  statusTone?: string | null;
  notes?: string | null;
};
export type CreateProjectConstructionTaskRequest = Schemas['CreateProjectConstructionTaskRequest'] & {
  wbsCode?: string;
  level?: number;
  parentId?: string | null;
  isGroup?: boolean;
  department?: string | null;
  statusLabel?: string | null;
  statusTone?: string | null;
  notes?: string | null;
};
export type UpdateProjectConstructionTaskRequest = Schemas['UpdateProjectConstructionTaskRequest'] & {
  wbsCode?: string;
  level?: number;
  parentId?: string | null;
  isGroup?: boolean;
  department?: string | null;
  statusLabel?: string | null;
  statusTone?: string | null;
  notes?: string | null;
};

export type ProjectPurchasingProgressLineApiDto = Schemas['ProjectPurchasingProgressLineDto'];
export type ProjectPurchasingProgressReceiptLineApiDto = Schemas['ProjectPurchasingProgressReceiptLineDto'];
export type ProjectPurchasingProgressReceiptApiDto = Schemas['ProjectPurchasingProgressReceiptDto'];
export type ProjectPurchasingProgressOrderApiDto = Schemas['ProjectPurchasingProgressOrderDto'];
export type ProjectPurchasingProgressPlanApiDto = Schemas['ProjectPurchasingProgressPlanDto'];
export type ProjectPurchasingProgressApiDto = Schemas['ProjectPurchasingProgressDto'];

export type StockMatrixProjectColumnApiDto = Schemas['StockMatrixProjectColumnDto'] & {
  actualExportQty?: number;
};
export type StockMatrixRowApiDto = Omit<Schemas['StockMatrixRowDto'], 'projects' | 'factoryLatestPrice'> & {
  projects: StockMatrixProjectColumnApiDto[];
  factoryQty?: number;
  factoryLatestPrice?: number;
  factoryValue?: number;
};

export interface CompanyStockAvailabilityApiDto {
  materialCode: string;
  generalAvailableQty: number;
  factoryAvailableQty: number;
}

export interface ProjectCostBreakdownDto {
  projectCode: string;
  directMaterialImportValue: number;
  factoryIssuedValue: number;
  factoryReturnedValue: number;
  serviceExpenseValue: number;
  totalActualCost: number;
  materialBudget: number;
  remainingBudget: number;
}

export interface SupplierPrimaryContactDto {
  id: number;
  fullName: string;
  position?: string | null;
  phone?: string | null;
  email?: string | null;
  role: string;
}

export interface SupplierAttachmentDto {
  id: string;
  supplierId: number;
  docType: string;
  docTypeLabel: string;
  fileName: string;
  fileSizeBytes: number;
  contentType: string;
  uploadedAt: string;
  uploadedByName?: string | null;
  downloadUrl?: string | null;
}

export interface SupplierAdditionalContactInput {
  fullName?: string;
  position?: string;
  phone?: string;
  email?: string;
}

export type SupplierApiDto = Omit<Schemas['SupplierDto'], 'primaryContact' | 'contactCount'> & {
  taxCode?: string | null;
  supplierType?: string | null;
  scope?: string | null;
  website?: string | null;
  primaryContact?: SupplierPrimaryContactDto | null;
  additionalContacts?: SupplierAdditionalContactInput[] | null;
  attachments?: SupplierAttachmentDto[] | null;
  contactCount?: number;
};
export type SupplierLatestEvaluationApiDto = Schemas['SupplierLatestEvaluationDto'];
export type UpsertSupplierRequest = Schemas['UpsertSupplierRequest'] & {
  taxCode?: string | null;
  supplierType?: string | null;
  scope?: string | null;
  website?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPosition?: string | null;
  additionalContacts?: SupplierAdditionalContactInput[];
};
export type SupplierNextCodeApiDto = Schemas['SupplierNextCodeDto'];

export interface OpeningStockItemPreviewDto {
  materialCode: string;
  materialName: string;
  unit: string;
  qty: number;
  unitPrice: number;
  totalAmount: number;
  note?: string | null;
  isValid: boolean;
  error?: string | null;
}

export interface OpeningStockPreviewResponseDto {
  totalRows: number;
  validRows: number;
  errorRows: number;
  totalQty: number;
  totalAmount: number;
  items: OpeningStockItemPreviewDto[];
}

export interface OpeningStockImportResultDto {
  ticketCode: string;
  totalItems: number;
  totalQty: number;
  totalAmount: number;
  message: string;
  skippedCount?: number;
}

export interface SupplierImportRowPreviewDto {
  supplierCode?: string | null;
  supplierName: string;
  taxCode?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  supplierType?: string | null;
  scope?: string | null;
  maxDebtDays: number;
  creditLimit?: number | null;
  paymentTerms?: string | null;
  industryGroups?: string | null;
  classification?: string | null;
  rating?: string | null;
  headquartersAddress?: string | null;
  factoryAddress?: string | null;
  contactName?: string | null;
  contactPosition?: string | null;
  attachmentNote?: string | null;
  isValid: boolean;
  error?: string | null;
}

export interface SupplierImportPreviewResponseDto {
  totalRows: number;
  validRows: number;
  errorRows: number;
  rows: SupplierImportRowPreviewDto[];
  availableSheets?: string[];
  selectedSheet?: string;
}

export interface SupplierImportResultDto {
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: string[];
}

export type ProjectLedgerKind = 'import' | 'export' | 'transfer';

export interface MaterialUnitImportRowDto {
  rowNumber: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  note?: string | null;
  isValid: boolean;
  errorMessage?: string | null;
  isExisting: boolean;
}

export interface MaterialUnitImportErrorDto {
  rowNumber: number;
  field: string;
  message: string;
}

export interface MaterialUnitImportParseResultDto {
  totalRows: number;
  validRowCount: number;
  existingRowCount: number;
  errorRowCount: number;
  rows: MaterialUnitImportRowDto[];
  errors: MaterialUnitImportErrorDto[];
}

export interface MaterialUnitImportBatchRequest {
  rows: MaterialUnitImportRowDto[];
  overwriteExisting?: boolean;
}

export interface MaterialUnitImportResultDto {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  totalProcessed: number;
  importedNames: string[];
  errors: string[];
}

export interface ProjectImportRowPreviewDto {
  rowNumber: number;
  projectCode: string;
  projectName: string;
  clientName?: string | null;
  stage?: string | null;
  pmName?: string | null;
  startDate: string;
  endDate?: string | null;
  materialBudget: number;
  note?: string | null;
  isValid: boolean;
  isExisting: boolean;
  error?: string | null;
}

export interface ProjectImportPreviewResponseDto {
  availableSheets: string[];
  selectedSheet: string;
  totalRows: number;
  validRows: number;
  existingRows: number;
  errorRows: number;
  rows: ProjectImportRowPreviewDto[];
}

export interface ProjectImportResultDto {
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: string[];
}

/** Shared list envelope (matches SharedKernel PagedResult&lt;T&gt; JSON). */
export interface PagedApiResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export type { PurchasePlanLineApiDto } from './api/purchasingApi';
export type { WmsProjectXntDetailRowApiDto } from './api/wms/opsApi';
