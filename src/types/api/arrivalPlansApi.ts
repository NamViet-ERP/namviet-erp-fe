/**
 * Arrival plans — OpenAPI aliases.
 * Regenerate: `npm run api:sync` (BE must be up).
 */
import type { components } from '../generated/openapi';

type Schemas = components['schemas'];

export type ArrivalPlanLineStatus = 'upcoming' | 'due_today' | 'overdue' | 'unscheduled';

export type ArrivalPlanLineApiDto = Omit<
  Schemas['ArrivalPlanLineDto'],
  'expectedDeliveryDate' | 'lineStatus'
> & {
  expectedDeliveryDate: string | null;
  lineStatus: ArrivalPlanLineStatus | (string & {});
  poCode?: string | null;
  pendingReceiptCode?: string | null;
  sourceType?: string;
  delayDays?: number | null;
};

export type ArrivalPlanProjectApiDto = Omit<Schemas['ArrivalPlanProjectDto'], 'lines'> & {
  unscheduledCount?: number;
  lines: ArrivalPlanLineApiDto[];
};

export type ArrivalPlanListApiDto = Omit<
  Schemas['ArrivalPlanListResponse'],
  'daysAhead' | 'windowFrom' | 'windowTo' | 'projects'
> & {
  daysAhead?: number | null;
  windowFrom?: string | null;
  windowTo?: string | null;
  projects: ArrivalPlanProjectApiDto[];
};

export interface ArrivalPlansListParams {
  projectCode?: string;
  lineStatus?: ArrivalPlanLineStatus;
  overdueLookbackDays?: number;
}
