import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminUsersService,
  type AdminUserListParams,
  type AdminUserPagedResult,
  type AdminUserRow,
} from '../services/adminUsersService';
import { departmentsService, type DepartmentApiDto, type DepartmentUserDto } from '../services/departmentsService';
import { queryKeys } from '../services/queryKeys';
import {
  supplierPriceBookService,
  type SupplierPriceBookListResponseDto,
  type SupplierPriceBookSettingsDto,
  type SupplierPriceEntryDto,
} from '../services/supplierPriceBookService';
import { adminUsersListQueryKey, useToggleAdminUserStatus } from './useAdminUsers';
import {
  useAssignDepartmentUsers,
  useCreateDepartment,
  useDeleteDepartment,
  useRemoveDepartmentUser,
  useUpdateDepartment,
} from './useDepartments';
import {
  useApproveSupplierPriceEntry,
  useDeactivateSupplierPriceEntry,
  useDeleteSupplierPriceEntry,
  useRejectSupplierPriceEntry,
  useUpdateSupplierPriceBookSettings,
} from './useSupplierPriceBook';

vi.mock('../services/departmentsService', () => ({
  departmentsService: {
    list: vi.fn(),
    getById: vi.fn(),
    listMembers: vi.fn(),
    listUsers: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    assignEmployees: vi.fn(),
    assignUsers: vi.fn(),
    removeUser: vi.fn(),
  },
}));

vi.mock('../services/supplierPriceBookService', async () => {
  const actual = await vi.importActual<typeof import('../services/supplierPriceBookService')>(
    '../services/supplierPriceBookService',
  );
  return {
    ...actual,
    supplierPriceBookService: {
      ...actual.supplierPriceBookService,
      list: vi.fn(),
      approve: vi.fn(),
      reject: vi.fn(),
      deactivate: vi.fn(),
      remove: vi.fn(),
      updateSettings: vi.fn(),
    },
  };
});

vi.mock('../services/adminUsersService', async () => {
  const actual = await vi.importActual<typeof import('../services/adminUsersService')>(
    '../services/adminUsersService',
  );
  return {
    ...actual,
    adminUsersService: {
      ...actual.adminUsersService,
      toggleStatus: vi.fn(),
    },
  };
});

describe('Hook mutations (optimistic settings/admin vs server-confirmed price book workflow)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let qc: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    qc = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    qc.clear();
    vi.unstubAllGlobals();
  });

  function renderHook<T>(useHookFn: () => T): { current: T } {
    const result = {} as { current: T };
    function Harness() {
      result.current = useHookFn();
      return null;
    }
    act(() => {
      root.render(
        createElement(QueryClientProvider, { client: qc }, createElement(Harness)),
      );
    });
    return result;
  }

  it('useDepartments mutations optimistically update cache and rollback on error', async () => {
    const listKey = [...queryKeys.hrDepartments.all, 'list', false] as const;
    const usersKey = [...queryKeys.hrDepartments.all, 'users', 1] as const;

    const initialDepts: DepartmentApiDto[] = [
      {
        id: 1,
        code: 'CU',
        name: 'Phòng Cung ứng',
        block: 'Vận hành',
        parentId: null,
        isActive: true,
        employeeCount: 1,
        userCount: 2,
        children: [],
      },
    ];
    const initialUsers: DepartmentUserDto[] = [
      { id: 'u1', employeeCode: 'E01', name: 'Nguyễn Văn A', email: 'a@nv.vn', role: 'CU', isActive: true },
    ];

    qc.setQueryData(listKey, initialDepts);
    qc.setQueryData(usersKey, initialUsers);

    // 1. Create optimistic + rollback on error
    let rejectCreate!: (err: Error) => void;
    vi.mocked(departmentsService.create).mockImplementation(
      () => new Promise((_, rej) => { rejectCreate = rej; }),
    );
    const createHook = renderHook(() => useCreateDepartment());

    let createPromise!: Promise<unknown>;
    await act(async () => {
      createPromise = createHook.current.mutateAsync({ code: 'KHO', name: 'Kho hàng', block: 'Vận hành', parentId: null });
      await Promise.resolve();
    });

    const afterOptimisticCreate = qc.getQueryData<DepartmentApiDto[]>(listKey);
    expect(afterOptimisticCreate).toHaveLength(2);
    expect(afterOptimisticCreate?.[1].code).toBe('KHO');

    await act(async () => {
      rejectCreate(new Error('Network error'));
      await createPromise.catch(() => {});
    });

    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)).toEqual(initialDepts);

    // 2. Update optimistic + rollback
    let rejectUpdate!: (err: Error) => void;
    vi.mocked(departmentsService.update).mockImplementation(
      () => new Promise((_, rej) => { rejectUpdate = rej; }),
    );
    const updateHook = renderHook(() => useUpdateDepartment());
    let updatePromise!: Promise<unknown>;
    await act(async () => {
      updatePromise = updateHook.current.mutateAsync({
        id: 1,
        body: { code: 'CU-NEW', name: 'Cung ứng mới', block: 'Vận hành', parentId: null },
      });
      await Promise.resolve();
    });
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)?.[0].name).toBe('Cung ứng mới');

    await act(async () => {
      rejectUpdate(new Error('Update failed'));
      await updatePromise.catch(() => {});
    });
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)?.[0].name).toBe('Phòng Cung ứng');

    // 3. Assign & Remove user optimistic + rollback
    let rejectAssign!: (err: Error) => void;
    vi.mocked(departmentsService.assignUsers).mockImplementation(
      () => new Promise((_, rej) => { rejectAssign = rej; }),
    );
    const assignHook = renderHook(() => useAssignDepartmentUsers());
    let assignPromise!: Promise<unknown>;
    await act(async () => {
      assignPromise = assignHook.current.mutateAsync({
        id: 1,
        userIds: ['u2', 'u3'],
        optimisticUsers: [
          { id: 'u2', employeeCode: 'E02', name: 'Trần Thị B', email: 'b@nv.vn', role: 'KHO', isActive: true },
          { id: 'u3', employeeCode: 'E03', name: 'Lê Văn C', email: 'c@nv.vn', role: 'CU', isActive: true },
        ],
      });
      await Promise.resolve();
    });
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)?.[0].userCount).toBe(4);
    expect(qc.getQueryData<DepartmentUserDto[]>(usersKey)).toHaveLength(3);
    expect(qc.getQueryData<DepartmentUserDto[]>(usersKey)?.map(u => u.id)).toEqual(['u1', 'u2', 'u3']);
    await act(async () => {
      rejectAssign(new Error('Assign failed'));
      await assignPromise.catch(() => {});
    });
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)?.[0].userCount).toBe(2);
    expect(qc.getQueryData<DepartmentUserDto[]>(usersKey)).toEqual(initialUsers);

    let rejectRemoveUser!: (err: Error) => void;
    vi.mocked(departmentsService.removeUser).mockImplementation(
      () => new Promise((_, rej) => { rejectRemoveUser = rej; }),
    );
    const removeUserHook = renderHook(() => useRemoveDepartmentUser());
    let removeUserPromise!: Promise<unknown>;
    await act(async () => {
      removeUserPromise = removeUserHook.current.mutateAsync({ id: 1, userId: 'u1' });
      await Promise.resolve();
    });
    expect(qc.getQueryData<DepartmentUserDto[]>(usersKey)).toHaveLength(0);
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)?.[0].userCount).toBe(1);
    await act(async () => {
      rejectRemoveUser(new Error('Remove failed'));
      await removeUserPromise.catch(() => {});
    });
    expect(qc.getQueryData<DepartmentUserDto[]>(usersKey)).toHaveLength(1);
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)?.[0].userCount).toBe(2);

    // 4. Delete optimistic + rollback
    let rejectDelete!: (err: Error) => void;
    vi.mocked(departmentsService.remove).mockImplementation(
      () => new Promise((_, rej) => { rejectDelete = rej; }),
    );
    const deleteHook = renderHook(() => useDeleteDepartment());
    let deletePromise!: Promise<unknown>;
    await act(async () => {
      deletePromise = deleteHook.current.mutateAsync(1);
      await Promise.resolve();
    });
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)).toHaveLength(0);
    await act(async () => {
      rejectDelete(new Error('Delete failed'));
      await deletePromise.catch(() => {});
    });
    expect(qc.getQueryData<DepartmentApiDto[]>(listKey)).toHaveLength(1);
  });

  it('useSupplierPriceBook workflow mutations stay unchanged while pending and on error, invalidating only after HTTP 200', async () => {
    const listKey = queryKeys.supplierPriceBook.list({});
    const initialEntry: SupplierPriceEntryDto = {
      id: 'p1',
      materialCode: 'M-01',
      materialName: 'Thép I200',
      supplierId: 10,
      supplierName: 'Hòa Phát',
      unit: 'Cây',
      kgPerUnit: 25,
      unitPrice: 500000,
      currency: 'VND',
      vatIncluded: false,
      vatRate: null,
      minQty: null,
      leadTimeDays: null,
      validFrom: '2026-12-01',
      validTo: null,
      status: 'Pending',
      source: 'Manual',
      note: null,
      rejectReason: null,
      priceDeviationReason: null,
      createdById: 'u1',
      createdByName: 'Admin',
      approvedById: null,
      approvedByName: null,
      approvedAt: null,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };
    const initialList: SupplierPriceBookListResponseDto = {
      items: [initialEntry],
      summary: { total: 1, active: 0, pending: 1, rejected: 0, superseded: 0, expired: 0 },
    };
    qc.setQueryData(listKey, initialList);
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

    // Approve: stays Pending while pending and on error, invalidates on resolve
    let resolveApprove!: (val: SupplierPriceEntryDto) => void;
    let rejectApprove!: (err: Error) => void;
    vi.mocked(supplierPriceBookService.approve)
      .mockImplementationOnce(() => new Promise((_, rej) => { rejectApprove = rej; }))
      .mockImplementationOnce(() => new Promise(res => { resolveApprove = res; }));
    const approveHook = renderHook(() => useApproveSupplierPriceEntry());

    let p!: Promise<unknown>;
    await act(async () => {
      p = approveHook.current.mutateAsync('p1');
      await Promise.resolve();
    });
    expect(qc.getQueryData<SupplierPriceBookListResponseDto>(listKey)).toEqual(initialList);

    await act(async () => {
      rejectApprove(new Error('Approve failed'));
      await p.catch(() => {});
    });
    expect(qc.getQueryData<SupplierPriceBookListResponseDto>(listKey)).toEqual(initialList);
    expect(invalidateSpy).not.toHaveBeenCalled();

    await act(async () => {
      p = approveHook.current.mutateAsync('p1');
      await Promise.resolve();
    });
    expect(qc.getQueryData<SupplierPriceBookListResponseDto>(listKey)?.items[0].status).toBe('Pending');
    await act(async () => {
      resolveApprove({ ...initialEntry, status: 'Active' });
      await p;
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.supplierPriceBook.all });

    // Reject
    invalidateSpy.mockClear();
    let rejectReject!: (err: Error) => void;
    let resolveReject!: (val: SupplierPriceEntryDto) => void;
    vi.mocked(supplierPriceBookService.reject)
      .mockImplementationOnce(() => new Promise((_, rej) => { rejectReject = rej; }))
      .mockImplementationOnce(() => new Promise(res => { resolveReject = res; }));
    const rejectHook = renderHook(() => useRejectSupplierPriceEntry());

    await act(async () => {
      p = rejectHook.current.mutateAsync({ id: 'p1', rejectReason: 'Giá cao' });
      await Promise.resolve();
    });
    expect(qc.getQueryData<SupplierPriceBookListResponseDto>(listKey)).toEqual(initialList);
    await act(async () => {
      rejectReject(new Error('Reject failed'));
      await p.catch(() => {});
    });
    expect(invalidateSpy).not.toHaveBeenCalled();

    await act(async () => {
      p = rejectHook.current.mutateAsync({ id: 'p1', rejectReason: 'Giá cao' });
      await Promise.resolve();
    });
    await act(async () => {
      resolveReject({ ...initialEntry, status: 'Rejected', rejectReason: 'Giá cao' });
      await p;
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.supplierPriceBook.all });

    // Deactivate
    invalidateSpy.mockClear();
    let rejectDeactivate!: (err: Error) => void;
    let resolveDeactivate!: (val: SupplierPriceEntryDto) => void;
    vi.mocked(supplierPriceBookService.deactivate)
      .mockImplementationOnce(() => new Promise((_, rej) => { rejectDeactivate = rej; }))
      .mockImplementationOnce(() => new Promise(res => { resolveDeactivate = res; }));
    const deactivateHook = renderHook(() => useDeactivateSupplierPriceEntry());

    await act(async () => {
      p = deactivateHook.current.mutateAsync('p1');
      await Promise.resolve();
    });
    expect(qc.getQueryData<SupplierPriceBookListResponseDto>(listKey)).toEqual(initialList);
    await act(async () => {
      rejectDeactivate(new Error('Deactivate failed'));
      await p.catch(() => {});
    });
    expect(invalidateSpy).not.toHaveBeenCalled();

    await act(async () => {
      p = deactivateHook.current.mutateAsync('p1');
      await Promise.resolve();
    });
    await act(async () => {
      resolveDeactivate({ ...initialEntry, status: 'Superseded' });
      await p;
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.supplierPriceBook.all });

    // Delete
    invalidateSpy.mockClear();
    let rejectDelete!: (err: Error) => void;
    let resolveDelete!: () => void;
    vi.mocked(supplierPriceBookService.remove)
      .mockImplementationOnce(() => new Promise((_, rej) => { rejectDelete = rej; }))
      .mockImplementationOnce(() => new Promise(res => { resolveDelete = () => res(undefined); }));
    const deleteHook = renderHook(() => useDeleteSupplierPriceEntry());

    await act(async () => {
      p = deleteHook.current.mutateAsync('p1');
      await Promise.resolve();
    });
    expect(qc.getQueryData<SupplierPriceBookListResponseDto>(listKey)).toEqual(initialList);
    await act(async () => {
      rejectDelete(new Error('Delete failed'));
      await p.catch(() => {});
    });
    expect(invalidateSpy).not.toHaveBeenCalled();

    await act(async () => {
      p = deleteHook.current.mutateAsync('p1');
      await Promise.resolve();
    });
    await act(async () => {
      resolveDelete();
      await p;
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.supplierPriceBook.all });
  });

  it('useUpdateSupplierPriceBookSettings updates settings optimistically and rolls back on error', async () => {
    const initialSettings: SupplierPriceBookSettingsDto = {
      deviationThresholdPercent: 30,
      expiringSoonDays: 15,
      requireDeviationReason: true,
      blockExpiredOnPo: false,
    };
    qc.setQueryData(queryKeys.supplierPriceBook.settings, initialSettings);
    let rejectSettings!: (err: Error) => void;
    vi.mocked(supplierPriceBookService.updateSettings).mockImplementation(
      () => new Promise((_, rej) => { rejectSettings = rej; }),
    );
    const settingsHook = renderHook(() => useUpdateSupplierPriceBookSettings());
    let p!: Promise<unknown>;
    await act(async () => {
      p = settingsHook.current.mutateAsync({ ...initialSettings, blockExpiredOnPo: true });
      await Promise.resolve();
    });
    expect(
      qc.getQueryData<SupplierPriceBookSettingsDto>(queryKeys.supplierPriceBook.settings)?.blockExpiredOnPo,
    ).toBe(true);
    await act(async () => {
      rejectSettings(new Error('Settings failed'));
      await p.catch(() => {});
    });
    expect(qc.getQueryData<SupplierPriceBookSettingsDto>(queryKeys.supplierPriceBook.settings)).toEqual(
      initialSettings,
    );
  });

  it('useToggleAdminUserStatus optimistically updates list, detail, and summary counts and rolls back on error', async () => {
    const listParams: AdminUserListParams = { page: 1, pageSize: 15 };
    const listKey = adminUsersListQueryKey(listParams);
    const detailKey = queryKeys.adminUsers.detail('acc-014', 'employee');

    const initialRow: AdminUserRow = {
      id: 'emp-014',
      toggleId: 'acc-014',
      accountUserId: 'acc-014',
      source: 'employee',
      hasAccount: true,
      employeeCode: 'NV-2026-014',
      fullName: 'Nguyễn Minh Tuấn',
      email: 'tuan.nm@mayzer.vn',
      phone: '0908123456',
      department: 'Kho & Vật tư',
      position: 'Thủ kho công trình',
      role: 'Thủ kho',
      roleCode: 'storekeeper',
      statusLabel: 'Hoạt động',
      isActive: true,
      canToggle: true,
      canProvision: false,
      createdAt: '2026-02-10T08:00:00Z',
    };

    const initialPaged: AdminUserPagedResult = {
      items: [initialRow],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
      summary: { total: 1, pending: 0, active: 1, inactive: 0 },
    };

    qc.setQueryData(listKey, initialPaged);
    qc.setQueryData(detailKey, initialRow);

    let rejectToggle!: (err: Error) => void;
    vi.mocked(adminUsersService.toggleStatus).mockImplementation(
      () => new Promise((_, rej) => { rejectToggle = rej; }),
    );

    const toggleHook = renderHook(() => useToggleAdminUserStatus(listParams));
    let p!: Promise<unknown>;
    await act(async () => {
      p = toggleHook.current.mutateAsync({ toggleId: 'acc-014', enabled: false, source: 'employee' });
      await Promise.resolve();
    });

    const optimisticList = qc.getQueryData<AdminUserPagedResult>(listKey);
    expect(optimisticList?.items[0].isActive).toBe(false);
    expect(optimisticList?.items[0].statusLabel).toBe('Khóa');
    expect(optimisticList?.summary).toEqual({ total: 1, pending: 0, active: 0, inactive: 1 });

    const optimisticDetail = qc.getQueryData<AdminUserRow>(detailKey);
    expect(optimisticDetail?.isActive).toBe(false);
    expect(optimisticDetail?.statusLabel).toBe('Khóa');

    await act(async () => {
      rejectToggle(new Error('Toggle failed'));
      await p.catch(() => {});
    });

    expect(qc.getQueryData<AdminUserPagedResult>(listKey)).toEqual(initialPaged);
    expect(qc.getQueryData<AdminUserRow>(detailKey)).toEqual(initialRow);
  });
});
