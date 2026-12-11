import { apiClient } from '../lib/apiClient';
import type {
  AssignDepartmentMembersRequest,
  DepartmentApiDto as OpenApiDepartmentDto,
  DepartmentMemberApiDto,
  UpsertDepartmentRequest,
} from '../types/api/hrApi';

export type DepartmentApiDto = OpenApiDepartmentDto & {
  userCount?: number;
};

export interface DepartmentUserDto {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

export type { DepartmentMemberApiDto, UpsertDepartmentRequest };

const BASE = '/api/hr/departments';

export const departmentsService = {
  list(activeOnly = false): Promise<DepartmentApiDto[]> {
    return apiClient.get<DepartmentApiDto[]>(BASE, { activeOnly });
  },

  getById(id: number): Promise<DepartmentApiDto> {
    return apiClient.get<DepartmentApiDto>(`${BASE}/${id}`);
  },

  listMembers(id: number): Promise<DepartmentMemberApiDto[]> {
    return apiClient.get<DepartmentMemberApiDto[]>(`${BASE}/${id}/employees`);
  },

  listUsers(id: number): Promise<DepartmentUserDto[]> {
    return apiClient.get<DepartmentUserDto[]>(`${BASE}/${id}/users`);
  },

  create(body: UpsertDepartmentRequest): Promise<{ id: number }> {
    return apiClient.post<{ id: number }>(BASE, body);
  },

  update(id: number, body: UpsertDepartmentRequest): Promise<void> {
    return apiClient.put<void>(`${BASE}/${id}`, body);
  },

  remove(id: number): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  assignEmployees(id: number, employeeIds: number[]): Promise<{ assigned: number; departmentId: number }> {
    const body: AssignDepartmentMembersRequest = { employeeIds };
    return apiClient.post<{ assigned: number; departmentId: number }>(`${BASE}/${id}/employees`, body);
  },

  assignUsers(id: number, userIds: string[]): Promise<{ assigned: number; departmentId: number }> {
    return apiClient.post<{ assigned: number; departmentId: number }>(`${BASE}/${id}/users`, { userIds });
  },

  removeUser(id: number, userId: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}/users/${encodeURIComponent(userId)}`);
  },
};
