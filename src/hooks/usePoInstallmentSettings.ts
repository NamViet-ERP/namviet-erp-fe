import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DEFAULT_PO_INSTALLMENT_SETTINGS,
  poInstallmentSettingsService,
  type PoInstallmentSettingsDto,
} from '../services/poInstallmentSettingsService';
import { queryKeys } from '../services/queryKeys';

export type { PoInstallmentSettingsDto };

export interface UsePoInstallmentSettingsOptions {
  enabled?: boolean;
}

export function usePoInstallmentSettings(options: UsePoInstallmentSettingsOptions = {}) {
  const query = useQuery({
    queryKey: queryKeys.purchasingInstallmentSettings.all,
    queryFn: () => poInstallmentSettingsService.get(),
    enabled: options.enabled ?? true,
  });

  const settings = query.data ?? DEFAULT_PO_INSTALLMENT_SETTINGS;

  return {
    ...query,
    settings,
    maxInstallments: settings.maxInstallments,
    minAllowed: settings.minAllowed,
    maxAllowed: settings.maxAllowed,
  };
}

export function useUpdatePoInstallmentSettings() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (maxInstallments: number) =>
      poInstallmentSettingsService.update({ maxInstallments }),
    onMutate: async maxInstallments => {
      await qc.cancelQueries({ queryKey: queryKeys.purchasingInstallmentSettings.all });
      const previous = qc.getQueryData<PoInstallmentSettingsDto>(
        queryKeys.purchasingInstallmentSettings.all,
      );

      qc.setQueryData<PoInstallmentSettingsDto>(queryKeys.purchasingInstallmentSettings.all, {
        ...(previous ?? DEFAULT_PO_INSTALLMENT_SETTINGS),
        maxInstallments,
        updatedAt: new Date().toISOString(),
      });

      return { previous };
    },
    onError: (_err, _maxInstallments, context) => {
      if (context?.previous !== undefined) {
        qc.setQueryData(queryKeys.purchasingInstallmentSettings.all, context.previous);
      }
    },
    onSuccess: updated => {
      qc.setQueryData(queryKeys.purchasingInstallmentSettings.all, updated);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingInstallmentSettings.all });
    },
  });
}
