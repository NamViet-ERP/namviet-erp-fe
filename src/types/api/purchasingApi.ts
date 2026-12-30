/**
 * Purchasing API wire types — aliases of OpenAPI-generated schemas
 * (`src/types/generated/openapi.ts`). Regenerate with `npm run api:sync` (BE must be up).
 */
import type { components } from '../generated/openapi';

type Schemas = components['schemas'];

/** OpenAPI aliases — Purchase Plans */
export interface PurchasePlanLinePoApiDto {
  poCode: string;
  orderedQty: number;
  receivedQty: number;
}

export interface PurchasePlanRelatedPoApiDto {
  code: string;
  supplierName?: string | null;
  totalAmount: number;
  approvalStatus: string;
  orderPlacementStatus: string;
  deliveryStatus: string;
  paymentStatus: string;
  itemCount: number;
  createdAt: string;
}

export type PurchasePlanKind = 'plan' | 'adhoc';
export type PurchaseTargetScope = 'project' | 'factory';
export type PurchasePlanStatus =
  | 'draft'
  | 'pending_l1'
  | 'pending_l2'
  | 'approved'
  | 'active'
  | 'rejected'
  | 'closed'
  | 'superseded';
export type PurchasePlanLineType = 'material' | 'service' | 'expense';
export interface PurchasePlanRevisionSummaryApiDto {
  code: string;
  revisionNumber: number;
  status: string;
  isLatestRevision: boolean;
  createdAt: string;
  createdByName?: string | null;
  purchaseTotal: number;
  supersedesPlanCode?: string | null;
  supersededByPlanCode?: string | null;
  rejectReason?: string | null;
}
export type PurchasePlanApiDto = Omit<
  Schemas['PurchasePlanDto'],
  'projectCode' | 'targetScope' | 'revisionCount' | 'isUsed' | 'currentRevisionNumber'
> & {
  projectCode?: string | null;
  targetScope?: PurchaseTargetScope | string;
  targetWarehouseId?: string | null;
  revisionNumber?: number;
  currentRevisionNumber?: number;
  rootPlanCode?: string | null;
  supersedesPlanCode?: string | null;
  supersededByPlanCode?: string | null;
  isLatestRevision?: boolean;
  revisionCount?: number;
  pendingRevisionCode?: string | null;
  pendingRevisionStatus?: string | null;
  pendingRevisionId?: number | null;
  pendingRevisionNumber?: number | null;
  isUsed?: boolean;
  lineCount?: number;
};
export type PurchasePlanLineQuoteApiDto = Schemas['PurchasePlanLineQuoteDto'];
export type PurchasePlanLineApiDto = Omit<
  Schemas['PurchasePlanLineDto'],
  'materialCode' | 'lineType' | 'factoryIssuedQty' | 'generalIssuedQty'
> & {
  pos?: PurchasePlanLinePoApiDto[] | null;
  materialCode?: string | null;
  materialGroup?: string | null;
  lineType?: PurchasePlanLineType;
  description?: string | null;
  sourcePlanLineId?: number | null;
  selectedKgPerUnit?: number | null;
  factoryIssuedQty?: number;
  generalIssuedQty?: number;
};
export type PurchasePlanDetailApiDto = Omit<
  Schemas['PurchasePlanDetailDto'],
  'lines' | 'projectCode' | 'targetScope' | 'isUsed' | 'currentRevisionNumber'
> & {
  projectCode?: string | null;
  targetScope?: PurchaseTargetScope | string;
  targetWarehouseId?: string | null;
  lines: PurchasePlanLineApiDto[];
  relatedOrders?: PurchasePlanRelatedPoApiDto[] | null;
  revisionNumber?: number;
  currentRevisionNumber?: number;
  rootPlanCode?: string | null;
  supersedesPlanCode?: string | null;
  supersededByPlanCode?: string | null;
  isLatestRevision?: boolean;
  revisions?: PurchasePlanRevisionSummaryApiDto[] | null;
  isUsed?: boolean;
  lineCount?: number;
};

export type PurchasePlanRevisionStatus =
  | 'draft'
  | 'pending_l1'
  | 'pending_l2'
  | 'approved'
  | 'rejected';

export type PurchasePlanRevisionChangeType = 'unchanged' | 'modified' | 'added' | 'removed';

export interface PurchasePlanRevisionLineApiDto {
  planLineId?: number | null;
  lineNo: number;
  lineType: PurchasePlanLineType | string;
  systemName?: string | null;
  category?: string | null;
  materialGroup?: string | null;
  materialCode?: string | null;
  productName: string;
  spec?: string | null;
  description?: string | null;
  unit: string;
  quantity: number;
  kgPerUnit?: number | null;
  budgetUnitPrice?: number | null;
  budgetAmount?: number | null;
  proposalKgPerUnit?: number | null;
  proposalUnitPrice?: number | null;
  proposalAmount?: number | null;
  proposalSupplierName?: string | null;
  proposalNote?: string | null;
  proposalStatus?: string | null;
  purchaseKgPerUnit?: number | null;
  purchaseUnitPrice?: number | null;
  purchaseAmount?: number | null;
  purchaseSupplierName?: string | null;
  purchaseNote?: string | null;
  selectedUnitPrice?: number | null;
  selectedKgPerUnit?: number | null;
  selectedAmount?: number | null;
  selectedSupplierName?: string | null;
  selectionReason?: string | null;
  requiredDate?: string | null;
  expectedDeliveryDate?: string | null;
  lineNote?: string | null;
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
  generalIssuedQty?: number;
}

export interface PurchasePlanRevisionLineDiffApiDto {
  changeType: PurchasePlanRevisionChangeType | string;
  planLineId?: number | null;
  materialCode?: string | null;
  productName: string;
  unit: string;
  beforeQuantity?: number | null;
  afterQuantity?: number | null;
  beforeBudgetUnitPrice?: number | null;
  afterBudgetUnitPrice?: number | null;
  beforeBudgetAmount?: number | null;
  afterBudgetAmount?: number | null;
  beforeLineType?: string | null;
  afterLineType?: string | null;
  beforeLineNote?: string | null;
  afterLineNote?: string | null;
  beforeMaterialGroup?: string | null;
  afterMaterialGroup?: string | null;
}

export interface PurchasePlanRevisionApiDto {
  id: number;
  planCode: string;
  revisionNumber: number;
  status: PurchasePlanRevisionStatus | string;
  reason?: string | null;
  note?: string | null;
  budgetTotal: number;
  previousBudgetTotal: number;
  lines: PurchasePlanRevisionLineApiDto[];
  diffLines: PurchasePlanRevisionLineDiffApiDto[];
  createdById?: string | null;
  createdByName?: string | null;
  createdAt: string;
  submittedById?: string | null;
  submittedByName?: string | null;
  submittedAt?: string | null;
  l1ApprovedById?: string | null;
  l1ApprovedByName?: string | null;
  l1ApprovedAt?: string | null;
  l2ApprovedById?: string | null;
  l2ApprovedByName?: string | null;
  l2ApprovedAt?: string | null;
  rejectedById?: string | null;
  rejectedByName?: string | null;
  rejectedAt?: string | null;
  rejectReason?: string | null;
  updatedAt?: string | null;
}

export interface CreatePurchasePlanRevisionRequest {
  reason?: string | null;
}

export interface UpdatePurchasePlanRevisionLineRequest {
  planLineId?: number | null;
  lineType?: PurchasePlanLineType | string | null;
  systemName?: string | null;
  category?: string | null;
  materialGroup?: string | null;
  materialCode?: string | null;
  productName: string;
  spec?: string | null;
  description?: string | null;
  unit: string;
  quantity: number;
  kgPerUnit?: number | null;
  budgetUnitPrice?: number | null;
  proposalKgPerUnit?: number | null;
  proposalUnitPrice?: number | null;
  proposalAmount?: number | null;
  proposalSupplierName?: string | null;
  proposalNote?: string | null;
  proposalStatus?: string | null;
  purchaseKgPerUnit?: number | null;
  purchaseUnitPrice?: number | null;
  purchaseAmount?: number | null;
  purchaseSupplierName?: string | null;
  purchaseNote?: string | null;
  selectedUnitPrice?: number | null;
  selectedKgPerUnit?: number | null;
  selectedAmount?: number | null;
  selectedSupplierName?: string | null;
  selectionReason?: string | null;
  requiredDate?: string | null;
  expectedDeliveryDate?: string | null;
  lineNote?: string | null;
  generalIssuedQty?: number;
}

export interface UpdatePurchasePlanRevisionRequest {
  reason?: string | null;
  note?: string | null;
  lines: UpdatePurchasePlanRevisionLineRequest[];
}

export interface RejectPurchasePlanRevisionRequest {
  reason?: string | null;
}
export type PurchasePlanPagedApiDto = Omit<Schemas['PurchasePlanPagedResponse'], 'items'> & {
  items: PurchasePlanApiDto[];
};
export type PurchasePlanImportColumnMapApiDto = Schemas['PurchasePlanImportColumnMapDto'];
export type PurchasePlanImportQuotePreviewApiDto = Schemas['PurchasePlanImportQuotePreviewDto'];
export type PurchasePlanImportLinePreviewApiDto = Omit<Schemas['PurchasePlanImportLinePreviewDto'], 'materialCode' | 'lineType'> & {
  materialCode?: string | null;
  materialGroup?: string | null;
  lineType?: PurchasePlanLineType;
  description?: string | null;
  selectedKgPerUnit?: number | null;
};
export type PurchasePlanImportErrorApiDto = Schemas['PurchasePlanImportErrorDto'];
export type PurchasePlanImportPreviewApiDto = Omit<Schemas['PurchasePlanImportPreviewDto'], 'lines'> & {
  lines: PurchasePlanImportLinePreviewApiDto[];
};
/** BE name: ConfirmPurchasePlanImportRequest */
export type PurchasePlanImportConfirmRequest = Omit<Schemas['ConfirmPurchasePlanImportRequest'], 'projectCode'> & {
  projectCode?: string | null;
  targetScope?: PurchaseTargetScope | string;
};
export type CreatePurchasePlanLineQuoteRequest = Schemas['CreatePurchasePlanLineQuoteRequest'];
export type CreatePurchasePlanLineRequest = Omit<Schemas['CreatePurchasePlanLineRequest'], 'materialCode' | 'lineType'> & {
  materialCode?: string | null;
  materialGroup?: string | null;
  lineType?: PurchasePlanLineType;
  description?: string | null;
  sourcePlanLineId?: number | null;
  selectedKgPerUnit?: number | null;
};
export type CreatePurchasePlanRequest = Omit<Schemas['CreatePurchasePlanRequest'], 'lines' | 'projectCode'> & {
  projectCode?: string | null;
  targetScope?: PurchaseTargetScope | string;
  lines?: CreatePurchasePlanLineRequest[] | null;
};
export type UpdatePurchasePlanRequest = Omit<Schemas['UpdatePurchasePlanRequest'], 'lines'> & {
  lines?: CreatePurchasePlanLineRequest[] | null;
};
export type RejectPurchasePlanRequest = Schemas['RejectPurchasePlanRequest'];

/** OpenAPI aliases — Purchase Orders */
export type PurchaseOrderApprovalStatus =
  | 'draft'
  | 'pending_l1'
  | 'pending_l2'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export type PurchaseOrderApiDto = Omit<
  Schemas['PurchaseOrderDto'],
  | 'targetScope'
  | 'planTotalAmount'
  | 'priceVarianceAmount'
  | 'currentRevisionNumber'
  | 'revisionCount'
  | 'pendingRevisionId'
  | 'pendingRevisionNumber'
  | 'pendingRevisionStatus'
  | 'vatAmount'
  | 'totalAfterVat'
> & {
  targetScope?: PurchaseTargetScope | string;
  targetWarehouseId?: string | null;
  planTotalAmount?: number;
  priceVarianceAmount?: number;
  currentRevisionNumber?: number;
  revisionCount?: number;
  pendingRevisionId?: number | null;
  pendingRevisionNumber?: number | null;
  pendingRevisionStatus?: string | null;
  vatAmount?: number;
  totalAfterVat?: number;
};
export type PurchaseOrderLineApiDto = Omit<
  Schemas['PurchaseOrderLineDto'],
  'lineType' | 'acceptedServiceQty' | 'planUnitPrice' | 'planLineAmount' | 'priceVarianceAmount' | 'vatPercent' | 'vatAmount' | 'totalAfterVat'
> & {
  lineType?: PurchasePlanLineType | string;
  acceptedServiceQty?: number;
  serviceAcceptanceNote?: string | null;
  serviceAcceptedAt?: string | null;
  serviceAcceptedByName?: string | null;
  planUnitPrice?: number;
  planLineAmount?: number;
  priceVarianceAmount?: number;
  vatPercent?: number;
  vatAmount?: number;
  totalAfterVat?: number;
};
export type PurchaseOrderDetailApiDto = Omit<
  Schemas['PurchaseOrderDetailDto'],
  'lines' | 'targetScope' | 'planTotalAmount' | 'priceVarianceAmount' | 'currentRevisionNumber' | 'vatAmount' | 'totalAfterVat'
> & {
  supplierTaxCode?: string | null;
  targetScope?: PurchaseTargetScope | string;
  targetWarehouseId?: string | null;
  planTotalAmount?: number;
  priceVarianceAmount?: number;
  currentRevisionNumber?: number;
  vatAmount?: number;
  totalAfterVat?: number;
  lines: PurchaseOrderLineApiDto[];
};

export type PurchaseOrderRevisionStatus =
  | 'draft'
  | 'pending_l1'
  | 'pending_l2'
  | 'approved'
  | 'rejected'
  | 'superseded';

export type PurchaseOrderRevisionChangeType =
  | 'unchanged'
  | 'modified'
  | 'added'
  | 'removed';

export interface PurchaseOrderRevisionLineApiDto {
  poItemId?: number | null;
  planLineId?: number | null;
  materialCode?: string | null;
  sku?: string | null;
  name: string;
  spec?: string | null;
  unit: string;
  ordered: number;
  received: number;
  defected: number;
  acceptedServiceQty: number;
  poPrice: number;
  estPrice: number;
  kgPerUnit?: number | null;
  expectedDeliveryDate?: string | null;
  warrantyMonths?: number;
  warrantyAnchorType?: string;
  note?: string | null;
  lineAmount: number;
  vatPercent?: number;
  vatAmount?: number;
  totalAfterVat?: number;
  prevOrdered?: number | null;
  prevPoPrice?: number | null;
  prevLineAmount?: number | null;
  prevVatPercent?: number | null;
  changeType: PurchaseOrderRevisionChangeType | string;
}

export interface PurchaseOrderRevisionApiDto {
  id: number;
  poCode: string;
  revisionNumber: number;
  status: PurchaseOrderRevisionStatus | string;
  reason?: string | null;
  orderDate?: string | null;
  note?: string | null;
  totalAmount: number;
  previousTotalAmount: number;
  vatAmount?: number;
  totalAfterVat?: number;
  lines: PurchaseOrderRevisionLineApiDto[];
  createdByName?: string | null;
  createdAt: string;
  submittedAt?: string | null;
  l1ApprovedByName?: string | null;
  l1ApprovedAt?: string | null;
  l2ApprovedByName?: string | null;
  l2ApprovedAt?: string | null;
  rejectedByName?: string | null;
  rejectedAt?: string | null;
  rejectReason?: string | null;
  updatedAt?: string | null;
}

export interface CreatePurchaseOrderRevisionRequest {
  reason?: string | null;
}

export interface UpdatePurchaseOrderRevisionLineRequest {
  poItemId?: number | null;
  planLineId?: number | null;
  qty: number;
  unitPrice: number;
  expectedDeliveryDate?: string | null;
  note?: string | null;
  warrantyMonths?: number;
  warrantyAnchorType?: string;
  kgPerUnit?: number | null;
  vatPercent: number;
}

export interface UpdatePurchaseOrderRevisionRequest {
  reason?: string | null;
  orderDate?: string | null;
  note?: string | null;
  lines: UpdatePurchaseOrderRevisionLineRequest[];
}
export interface AcceptServiceLineRequest {
  poItemId: number;
  acceptedQty: number;
}
export interface AcceptServicesRequest {
  items: AcceptServiceLineRequest[];
  note?: string | null;
}

/** Factory Purchasing DTOs */
export interface FactoryPurchasingSummaryApiDto {
  totalPoAmount: number;
  totalImportedValue: number;
  totalPaidAmount: number;
  currentStockQty: number;
  currentStockValue: number;
  totalAllocatedToProjectsValue: number;
}
export interface FactoryStockItemApiDto {
  materialCode: string;
  materialName: string;
  unit: string;
  actualQty: number;
  availableQty: number;
  latestPrice: number;
  totalValue: number;
}
export interface FactoryProjectPlanLineApiDto {
  planLineId: number;
  planCode: string;
  lineNo: number;
  materialCode: string;
  productName: string;
  unit: string;
  plannedQty: number;
  orderedQty: number;
  factoryIssuedQty: number;
  remainingOrderableQty: number;
  factoryAvailableQty: number;
  factoryLatestPrice: number;
  planKind?: 'plan' | 'adhoc' | string;
  generalIssuedQty?: number;
  availableQty?: number;
  unitPrice?: number;
}
export interface FactoryProjectExportRowApiDto {
  projectCode: string;
  projectName: string;
  materialCode: string;
  materialName: string;
  unit: string;
  exportPurpose?: string | null;
  exportPurposeLabel?: string | null;
  totalQty: number;
  unitPrice: number;
  totalValue: number;
  voucherCount: number;
}
export interface FactoryProjectExportProjectSummaryApiDto {
  projectCode: string;
  projectName: string;
  totalQty: number;
  manufactureQty: number;
  installationQty: number;
  totalValue: number;
  voucherCount: number;
}
export interface FactoryProjectExportsReportApiDto {
  rows: FactoryProjectExportRowApiDto[];
  projects: FactoryProjectExportProjectSummaryApiDto[];
  grandTotalQty: number;
  grandTotalValue: number;
}
export type PurchaseOrderPagedApiDto = Omit<Schemas['PurchaseOrderPagedResponse'], 'items'> & {
  items: PurchaseOrderApiDto[];
};
export type CreatePurchaseOrderLineRequest = Schemas['CreatePurchaseOrderLineRequest'];
export type CreatePurchaseOrderRequest = Schemas['CreatePurchaseOrderRequest'];
export type UpdatePurchaseOrderRequest = Schemas['UpdatePurchaseOrderRequest'] & {
  supplierId?: number | null;
};
export type PurchaseOrderInstallmentApiDto = Schemas['PurchaseOrderInstallmentDto'];
export type PurchaseOrderInstallmentDocumentApiDto = Schemas['PurchaseOrderInstallmentDocumentDto'];
export type PurchaseOrderInstallmentRequest = Schemas['PurchaseOrderInstallmentRequest'];

/** OpenAPI aliases — Purchase Payments (also re-exported from poPaymentApi) */
export type PurchasePaymentVatScope = 'stage' | 'full_po' | 'custom';

export interface PurchasePaymentVatLineDto {
  poItemId: number;
  materialName: string;
  preVatAmount: number;
  vatRate: number | null;
  vatAmount: number;
}

export interface CreatePurchasePaymentVatLineRequest {
  poItemId: number;
  vatRate: number;
  vatAmount?: number;
}

export type PurchasePaymentApiDto = Omit<
  Schemas['PurchasePaymentDto'],
  'preVatAmount' | 'vatPercent' | 'vatAmount' | 'vatScope'
> & {
  preVatAmount?: number;
  vatPercent?: number | null;
  vatAmount?: number;
  vatScope?: PurchasePaymentVatScope;
  vatBasePercent?: number | null;
  vatLines?: PurchasePaymentVatLineDto[] | null;
};
export type PurchasePaymentPagedApiDto = Omit<Schemas['PurchasePaymentPagedResponse'], 'items'> & {
  items: PurchasePaymentApiDto[];
};
export type CreatePurchasePaymentRequest = Schemas['CreatePurchasePaymentRequest'] & {
  vatPercent?: number | null;
  vatAmount?: number;
  vatScope?: PurchasePaymentVatScope;
  vatBasePercent?: number | null;
  vatLines?: CreatePurchasePaymentVatLineRequest[] | null;
};
export type CreatePurchasePaymentPayload = CreatePurchasePaymentRequest;
export type PurchasePaymentPlanStageApiDto = Schemas['PurchasePaymentPlanStageDto'];
export type PurchasePaymentPlanRowApiDto = Schemas['PurchasePaymentPlanRowDto'] & {
  supplierName?: string | null;
};
export type PurchasePaymentPlanPagedApiDto = Schemas['PurchasePaymentPlanPagedResponse'];
export type PurchasePaymentNextStageApiDto = Omit<
  Schemas['PurchasePaymentNextStageDto'],
  'stageAmount' | 'preVatAmount' | 'vatPercent' | 'vatAmount' | 'defaultVatLines'
> & {
  stageAmount?: number;
  preVatAmount?: number;
  vatPercent?: number | null;
  vatAmount?: number;
  defaultVatLines?: PurchasePaymentVatLineDto[] | null;
};

/** OpenAPI aliases — PO attachments + plan variance */
export type PurchaseOrderAttachmentApiDto = Schemas['PurchaseOrderAttachmentDto'];
export type PurchaseOrderCommentApiDto = Schemas['PurchaseOrderCommentDto'];
export type CreatePurchaseOrderCommentRequest = Schemas['CreatePurchaseOrderCommentRequest'];
export type UpdatePurchaseOrderCommentRequest = Schemas['UpdatePurchaseOrderCommentRequest'];
export type PurchasePlanVarianceApiDto = Schemas['PurchasePlanVarianceDto'];
export type PurchasePlanVarianceLineApiDto = Schemas['PurchasePlanVarianceLineDto'];

/** OpenAPI aliases — Purchase documents (cross-PO list) */
export type PurchaseDocumentApiDto = Schemas['PurchaseDocumentDto'];
export type PurchaseDocumentPagedApiDto = Schemas['PurchaseDocumentPagedResponse'];

/** OpenAPI aliases — Purchase Contracts */
export type PurchaseContractApiDto = Schemas['PurchaseContractDto'];
export type PurchaseContractPagedApiDto = Schemas['PurchaseContractPagedResponse'];
export type CreatePurchaseContractRequest = Schemas['CreatePurchaseContractRequest'];
export type UpdatePurchaseContractRequest = Schemas['UpdatePurchaseContractRequest'];
export type ImportPurchaseContractsFromPoResult = Schemas['ImportPurchaseContractsFromPoResult'];

/** OpenAPI aliases — Purchase Warranties */
export interface PurchaseWarrantyClaimAttachmentApiDto {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedByName: string;
  uploadedAt: string;
}

export interface PurchaseWarrantyPhase1Fields {
  daysRemaining?: number | null;
  isExpiringSoon?: boolean;
}

export interface PurchaseWarrantyClaimPhase2Fields {
  affectedQuantity?: number | null;
  serialNumber?: string | null;
  sentToSupplierDate?: string | null;
  supplierContact?: string | null;
  expectedReturnDate?: string | null;
  resolution?: 'repair' | 'replace' | 'refund' | 'reject' | string | null;
  resolutionNote?: string | null;
  isOverdueReturn?: boolean;
  attachments?: PurchaseWarrantyClaimAttachmentApiDto[];
}

export type PurchaseWarrantyApiDto = Schemas['PurchaseWarrantyDto'] & PurchaseWarrantyPhase1Fields;
export type PurchaseWarrantyClaimApiDto = Schemas['PurchaseWarrantyClaimDto'] &
  PurchaseWarrantyClaimPhase2Fields;
export type PurchaseWarrantyDetailApiDto = Omit<Schemas['PurchaseWarrantyDetailDto'], 'claims'> &
  PurchaseWarrantyPhase1Fields & {
    claims: PurchaseWarrantyClaimApiDto[];
  };
export type UpdatePurchaseWarrantyRequest = Schemas['UpdatePurchaseWarrantyRequest'];
export type CreatePurchaseWarrantyClaimRequest = Schemas['CreatePurchaseWarrantyClaimRequest'] & {
  affectedQuantity?: number | null;
  serialNumber?: string | null;
  sentToSupplierDate?: string | null;
  supplierContact?: string | null;
  expectedReturnDate?: string | null;
};
export interface UpdatePurchaseWarrantyClaimProgressRequest {
  status?: string | null;
  resolution?: string | null;
  resolutionNote?: string | null;
  expectedReturnDate?: string | null;
  sentToSupplierDate?: string | null;
  supplierContact?: string | null;
  affectedQuantity?: number | null;
  serialNumber?: string | null;
}
export type ClosePurchaseWarrantyClaimRequest = Schemas['ClosePurchaseWarrantyClaimRequest'];
export type PurchaseWarrantyClaimListApiDto = Schemas['PurchaseWarrantyClaimListDto'] &
  PurchaseWarrantyClaimPhase2Fields;

/** OpenAPI aliases — Công nợ NCC (AP) */
export type SupplierPayableReportApiDto = Schemas['SupplierPayableReportDto'];
export type SupplierPayableKpiApiDto = Schemas['SupplierPayableKpiDto'];
export type SupplierPayableAgingBucketApiDto = Schemas['SupplierPayableAgingBucketDto'];
export type SupplierPayableSupplierRowApiDto = Schemas['SupplierPayableSupplierRowDto'];
export type SupplierPayableLineApiDto = Schemas['SupplierPayableLineDto'];
export type SupplierPayableUpcomingApiDto = Schemas['SupplierPayableUpcomingDto'];
export type SupplierPayableSnapshotApiDto = Schemas['SupplierPayableSnapshotDto'];

/** OpenAPI aliases — KHMH soft risk (NCC + vật tư) */
export type SupplierMaterialRiskPairRequest = Schemas['SupplierMaterialRiskPairRequest'];
export type SupplierMaterialRiskLookupRequest = Schemas['SupplierMaterialRiskLookupRequest'];
export type SupplierMaterialRiskApiDto = Schemas['SupplierMaterialRiskDto'];

/** OpenAPI aliases — Estimates / RFQ / Price book */
export type PurchaseEstimateListItemApiDto = Schemas['PurchaseEstimateListItemDto'];
export type PurchaseEstimatePagedApiDto = Schemas['PurchaseEstimatePagedResponse'];
export type PurchaseEstimateDetailApiDto = Schemas['PurchaseEstimateDetailDto'];
export type PurchaseEstimateLineApiDto = Schemas['PurchaseEstimateLineDto'];
export type PurchaseEstimateVersionSummaryApiDto = Schemas['PurchaseEstimateVersionSummaryDto'];
export type PurchaseEstimateProposalApiDto = Schemas['PurchaseEstimateProposalDto'];
export type PurchaseEstimateApprovalApiDto = Schemas['PurchaseEstimateApprovalDto'];
export type CreatePurchaseEstimateRequest = Schemas['CreatePurchaseEstimateRequest'];
export type UpdatePurchaseEstimateRequest = Schemas['UpdatePurchaseEstimateRequest'];
export type PurchaseEstimateLineInput = Schemas['PurchaseEstimateLineInput'];
export type PurchaseEstimateProposalInput = Schemas['PurchaseEstimateProposalInput'];
export type PurchaseEstimateShareLinkApiDto = Schemas['PurchaseEstimateShareLinkDto'];
export type RejectPurchaseEstimateRequest = Schemas['RejectPurchaseEstimateRequest'];
export type ConvertPurchaseEstimateResult = Schemas['ConvertPurchaseEstimateResult'];
export type PublicPurchaseEstimateApiDto = Schemas['PublicPurchaseEstimateDto'];
export type PublicPurchaseEstimatePreparerApiDto = Schemas['PublicPurchaseEstimatePreparerDto'];
export type SubmitPublicPurchaseEstimateRequest = Schemas['SubmitPublicPurchaseEstimateRequest'];

export type PurchaseRfqQuoteApiDto = Schemas['PurchaseRfqQuoteDto'];
export type PurchaseRfqQuotePagedApiDto = Schemas['PurchaseRfqQuotePagedResponse'];
export type UpsertPurchaseRfqQuoteRequest = Schemas['UpsertPurchaseRfqQuoteRequest'];
export type PurchaseRfqAverageApiDto = Schemas['PurchaseRfqAverageDto'];
export type PurchaseRfqWinRateApiDto = Schemas['PurchaseRfqWinRateDto'];

export type PriceBookItemApiDto = Schemas['PriceBookItemDto'];
export type PriceBookItemDetailApiDto = Schemas['PriceBookItemDetailDto'];
export type PriceBookMatrixApiDto = Schemas['PriceBookMatrixDto'];
export type PriceBookCategoryRowApiDto = Schemas['PriceBookCategoryRowDto'];
export type PriceBookMarginRowApiDto = Schemas['PriceBookMarginRowDto'];
export type UpsertPurchaseSellPriceRequest = Schemas['UpsertPurchaseSellPriceRequest'];
export type PriceBookEstimateRowApiDto = Schemas['PriceBookEstimateRowDto'];
export type PurchaseItemEstimatePriceApiDto = Schemas['PurchaseItemEstimatePriceDto'];
export type UpsertPurchaseItemEstimatePriceRequest = Schemas['UpsertPurchaseItemEstimatePriceRequest'];
