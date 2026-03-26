import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/sonner";
import {
  changeCashbackStatus,
  createCashback,
  getCashback,
  getAllTimeBudgetByCategory,
  getCashbackStats,
  getCategoryMeanScores,
  listAdminPeriods,
  listCashbacks,
  searchAuditEvents,
  updateCashback,
  upsertCashbackBudget,
  type AuditEvent,
  type Cashback,
  type CashbackBudgetUpsertRequest,
  type CashbackCreateRequest,
  type CashbackPatchRequest,
  type CashbackStats,
  type CashbackStatus,
} from "@/api/adminApi";
import { getCategoryIconKey, getCategoryIconKeyFromUrl } from "@/lib/categoryIcons";
import i18n from "@/i18n";
import { getErrorMessage } from "@/utils/apiError";

export const ADMIN_DEFAULT_PERIOD = "2026-03";

export interface AdminCashbackVm {
  id: string;
  name: string;
  engName?: string;
  subtitle: string;
  iconKey?: string;
  rateMin: number;
  rateMax: number;
  defaultRate: number;
  budget: number;
  spent: number;
  reserved: number;
  available: number;
  status: CashbackStatus;
  budgetState: string;
  periodMonth: string;
  clientsSelected: number;
  clientsActive: number;
  spendOperations: number;
  createdAt: string;
  updatedAt: string;
  hardCap: boolean;
}

export interface AuditEntryVm {
  date: string;
  action: string;
  author: string;
}

const adminQueryKeys = {
  cashbacks: (period: string) => ["admin", "cashbacks", period] as const,
  cashbackDetail: (cashbackId: string, period: string) =>
    ["admin", "cashback", cashbackId, period] as const,
  periods: ["admin", "periods"] as const,
  analytics: (period: string) => ["admin", "analytics", period] as const,
};

function useErrorToast(error: unknown, title: string) {
  useEffect(() => {
    if (!error) {
      return;
    }

    toast.error(title, {
      description: getErrorMessage(error, i18n.t, "toast.failedLoadData"),
    });
  }, [error, title]);
}

function showMutationError(title: string, error: unknown) {
  toast.error(title, {
    description: getErrorMessage(error, i18n.t, "toast.failedAction"),
  });
}

function buildVm(cashback: Cashback, stats: CashbackStats): AdminCashbackVm {
  const budget = cashback.budget;

  return {
    id: cashback.cashbackId,
    name: cashback.name,
    engName: cashback.engName,
    subtitle: cashback.subtitle ?? i18n.t("audit.noSubtitle"),
    iconKey: getCategoryIconKey({ name: cashback.name, iconUrl: cashback.iconUrl }),
    rateMin: cashback.cashbackPercentMin,
    rateMax: cashback.cashbackPercentMax,
    defaultRate: cashback.cashbackPercentDefault,
    budget: budget?.budgetLimit ?? 0,
    spent: budget?.budgetSpent ?? 0,
    reserved: budget?.budgetReserved ?? 0,
    available: budget?.budgetAvailable ?? 0,
    status: cashback.status,
    budgetState: budget?.budgetState ?? "available",
    periodMonth: cashback.period,
    clientsSelected: stats.selections,
    clientsActive: stats.spendOperations,
    spendOperations: stats.spendOperations,
    createdAt: cashback.createdAt ?? "",
    updatedAt: cashback.updatedAt ?? "",
    hardCap: budget?.hardCap ?? true,
  };
}

function formatAuditAction(event: AuditEvent) {
  switch (event.action) {
    case "created":
      return i18n.t("audit.created");
    case "updated":
      return i18n.t("audit.updated");
    case "status_changed":
      return event.afterJson?.status
        ? i18n.t("audit.statusChanged", { status: String(event.afterJson.status) })
        : i18n.t("audit.statusChangedNoStatus");
    case "upserted":
      return i18n.t("audit.budgetUpdated");
    default:
      return event.action;
  }
}

async function fetchCashbackVms(period: string) {
  const response = await listCashbacks({ period });
  const statsList = await Promise.all(
    response.items.map((cashback) => getCashbackStats(cashback.cashbackId, cashback.period)),
  );

  return response.items.map((cashback, index) => buildVm(cashback, statsList[index]));
}

export function useAdminCashbacks(period = ADMIN_DEFAULT_PERIOD) {
  const query = useQuery({
    queryKey: adminQueryKeys.cashbacks(period),
    queryFn: () => fetchCashbackVms(period),
  });

  useErrorToast(query.error, i18n.t("toast.failedLoadCashbacks"));
  return query;
}

export function useAdminCashbackDetail(cashbackId?: string, period = ADMIN_DEFAULT_PERIOD) {
  const query = useQuery({
    enabled: Boolean(cashbackId),
    queryKey: adminQueryKeys.cashbackDetail(cashbackId ?? "unknown", period),
    queryFn: async () => {
      if (!cashbackId) {
        throw new Error("cashbackId not provided");
      }

      const [cashback, stats, cashbackEvents, budgetEvents] = await Promise.all([
        getCashback(cashbackId),
        getCashbackStats(cashbackId, period),
        searchAuditEvents({ period, entityType: "cashback" }),
        searchAuditEvents({ period, entityType: "cashback_budget" }),
      ]);
      const history = [...cashbackEvents.items, ...budgetEvents.items]
        .filter((event) => {
          const relatedId = event.entityId === cashbackId;
          const relatedByPayload =
            event.afterJson?.cashbackId === cashbackId || event.beforeJson?.cashbackId === cashbackId;
          return relatedId || relatedByPayload;
        })
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map<AuditEntryVm>((event) => ({
          date: new Date(event.createdAt).toLocaleString(i18n.language === 'en' ? 'en-US' : 'ru-RU'),
          action: formatAuditAction(event),
          author: event.actorId,
        }));

      return {
        cashback,
        stats,
        vm: buildVm(cashback, stats),
        history,
      };
    },
  });

  useErrorToast(query.error, i18n.t("toast.failedLoadDetails"));
  return query;
}

export function useAdminPeriodsOverview() {
  const query = useQuery({
    queryKey: adminQueryKeys.periods,
    queryFn: listAdminPeriods,
  });

  useErrorToast(query.error, i18n.t("toast.failedLoadPeriods"));
  return query;
}

export function useAdminAnalytics(period = ADMIN_DEFAULT_PERIOD) {
  const query = useQuery({
    queryKey: adminQueryKeys.analytics(period),
    queryFn: async () => {
      const [cashbacks, allTimeRaw, meanScores] = await Promise.all([
        fetchCashbackVms(period),
        getAllTimeBudgetByCategory(),
        getCategoryMeanScores(),
      ]);

      const clientDistribution = cashbacks.map((cashback) => ({
        cashbackId: cashback.id,
        name: cashback.name,
        engName: cashback.engName,
        count: cashback.clientsSelected,
      }));

      const budgetData = cashbacks
        .map((cashback) => ({
          cashbackId: cashback.id,
          name: cashback.name,
          engName: cashback.engName,
          iconKey: cashback.iconKey,
          budget: cashback.budget,
          spent: cashback.spent,
          pct: cashback.budget === 0 ? 0 : Math.round((cashback.spent / cashback.budget) * 100),
        }))
        .sort((left, right) => right.pct - left.pct);

      const allTimeBudgetData = allTimeRaw.map((item) => ({
        name: item.name,
        engName: item.engName,
        iconKey: getCategoryIconKey({ name: item.name, iconUrl: item.iconUrl }),
        totalSpent: item.totalSpent,
      }));

      const conversionTop = cashbacks
        .map((cashback) => ({
          cashbackId: cashback.id,
          name: cashback.name,
          engName: cashback.engName,
          iconKey: cashback.iconKey,
          conversionRate:
            cashback.clientsSelected === 0
              ? 0
              : Math.round((cashback.clientsActive / cashback.clientsSelected) * 100),
        }))
        .sort((left, right) => right.conversionRate - left.conversionRate)
        .slice(0, 5);

      const cashbackById = new Map(cashbacks.map((c) => [c.id, c]));
      const cashbackByName = new Map(cashbacks.map((c) => [c.name.toLowerCase(), c]));
      const desirabilityData = meanScores
        .map((item) => {
          const cashback =
            (item.cashback_id ? cashbackById.get(item.cashback_id) : undefined) ??
            cashbackByName.get(item.cat_name.toLowerCase());
          return {
            cashbackId: item.cashback_id ?? item.cat_name,
            name: cashback?.name ?? item.cat_name,
            engName: cashback?.engName,
            iconKey: cashback?.iconKey,
            meanScore: item.mean_score,
          };
        })
        .sort((left, right) => right.meanScore - left.meanScore);

      return {
        budgetData,
        conversionTop,
        allTimeBudgetData,
        clientDistribution,
        desirabilityData,
      };
    },
  });

  useErrorToast(query.error, i18n.t("toast.failedLoadAnalytics"));
  return query;
}

export function useCreateCashbackMutation(period = ADMIN_DEFAULT_PERIOD) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CashbackCreateRequest) => createCashback(payload),
    onError: (error) => showMutationError(i18n.t("toast.failedCreate"), error),
    onSuccess: async (created, variables) => {
      const targetPeriod = created?.period ?? variables.period ?? period;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.cashbacks(targetPeriod) }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.periods }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.analytics(targetPeriod) }),
      ]);
    },
  });
}

export function useUpdateCashbackMutation(period = ADMIN_DEFAULT_PERIOD) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cashbackId,
      payload,
    }: {
      cashbackId: string;
      payload: CashbackPatchRequest;
    }) => updateCashback(cashbackId, payload),
    onError: (error) => showMutationError(i18n.t("toast.failedUpdate"), error),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.cashbacks(period) }),
        queryClient.invalidateQueries({
          queryKey: adminQueryKeys.cashbackDetail(variables.cashbackId, period),
        }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.analytics(period) }),
      ]);
    },
  });
}

export function useChangeCashbackStatusMutation(period = ADMIN_DEFAULT_PERIOD) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cashbackId,
      status,
      reason,
    }: {
      cashbackId: string;
      status: CashbackStatus;
      reason: string;
    }) => changeCashbackStatus(cashbackId, { status, reason }),
    onMutate: async (variables) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: adminQueryKeys.cashbacks(period) }),
        queryClient.cancelQueries({
          queryKey: adminQueryKeys.cashbackDetail(variables.cashbackId, period),
        }),
        queryClient.cancelQueries({ queryKey: adminQueryKeys.analytics(period) }),
      ]);

      const previousCashbacks = queryClient.getQueryData<AdminCashbackVm[]>(
        adminQueryKeys.cashbacks(period),
      );
      const previousDetail = queryClient.getQueryData<{
        cashback: Cashback;
        stats: CashbackStats;
        vm: AdminCashbackVm;
        history: AuditEntryVm[];
      }>(adminQueryKeys.cashbackDetail(variables.cashbackId, period));

      queryClient.setQueryData<AdminCashbackVm[]>(adminQueryKeys.cashbacks(period), (old) => {
        if (!old) return old;
        return old.map((item) =>
          item.id === variables.cashbackId ? { ...item, status: variables.status } : item,
        );
      });

      queryClient.setQueryData(adminQueryKeys.cashbackDetail(variables.cashbackId, period), (old) => {
        if (!old) return old;
        return {
          ...old,
          cashback: { ...old.cashback, status: variables.status },
          vm: { ...old.vm, status: variables.status },
        };
      });

      return { previousCashbacks, previousDetail };
    },
    onError: (error, variables, context) => {
      if (context?.previousCashbacks) {
        queryClient.setQueryData(adminQueryKeys.cashbacks(period), context.previousCashbacks);
      }
      if (context?.previousDetail) {
        queryClient.setQueryData(
          adminQueryKeys.cashbackDetail(variables.cashbackId, period),
          context.previousDetail,
        );
      }

      showMutationError(i18n.t("toast.failedStatus"), error);
    },
    onSettled: async (_, __, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.cashbacks(period) }),
        queryClient.invalidateQueries({
          queryKey: adminQueryKeys.cashbackDetail(variables.cashbackId, period),
        }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.analytics(period) }),
      ]);
    },
  });
}

export function useUpsertCashbackBudgetMutation(period = ADMIN_DEFAULT_PERIOD) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cashbackId,
      payload,
    }: {
      cashbackId: string;
      payload: CashbackBudgetUpsertRequest;
    }) => upsertCashbackBudget(cashbackId, payload),
    onError: (error) => showMutationError(i18n.t("toast.failedBudget"), error),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.cashbacks(period) }),
        queryClient.invalidateQueries({
          queryKey: adminQueryKeys.cashbackDetail(variables.cashbackId, period),
        }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.periods }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.analytics(period) }),
      ]);
    },
  });
}
