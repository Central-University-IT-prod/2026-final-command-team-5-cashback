import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CashbackProgressItem, ProgressResponse } from "@/api/types";
import {
  getCashbacks,
  getProgress,
  getSelectedCashbacks,
  spendInCashback,
} from "@/api/clientApi";
import {
  mergeNameMaps,
  readCashbackNameMap,
  writeCashbackNameMap,
} from "@/lib/cashbackNameCache";

type DevCashback = { cashbackId: string; name: string };

export const clientQueryKeys = {
  dashboard: (userId: string, period: string, language: string) =>
    ["client", "dashboard", userId, period, language] as const,
  devtoolsCashbacks: (userId: string, period: string, language: string) =>
    ["client", "devtools-cashbacks", userId, period, language] as const,
};

async function fetchClientDashboard(
  userId: string,
  period: string,
  language: string,
): Promise<ProgressResponse> {
  const [progress, selection] = await Promise.all([
    getProgress(period, language),
    getSelectedCashbacks(period, language),
  ]);

  const storedNameMap = readCashbackNameMap({ userId, period, language });
  const progressNameMap = Object.fromEntries(
    progress.items.map((item) => [
      item.cashbackId,
      { name: item.name, engName: item.engName },
    ]),
  );
  let nameMap = mergeNameMaps(storedNameMap, progressNameMap);

  const progressIds = new Set(progress.items.map((item) => item.cashbackId));
  const missingForZeroItems = selection.items.some(
    (selectionItem) =>
      selectionItem.state === "selected" &&
      !progressIds.has(selectionItem.cashbackId) &&
      !nameMap[selectionItem.cashbackId],
  );

  if (missingForZeroItems) {
    try {
      const recommendations = await getCashbacks(period, language);
      const recommendedNameMap = Object.fromEntries(
        recommendations.items.map((item) => [
          item.cashbackId,
          { name: item.name, engName: item.engName },
        ]),
      );
      nameMap = mergeNameMaps(nameMap, recommendedNameMap);
      writeCashbackNameMap({ userId, period, language, nameMap });
    } catch {
      // Best-effort: keep what we have (progress + stored cache).
    }
  }

  const progressById = new Map(progress.items.map((item) => [item.cashbackId, item]));
  const selectedItems = selection.items.filter((item) => item.state === "selected");
  const selectedProgressItems = selectedItems.flatMap((selectionItem) => {
    const existing = progressById.get(selectionItem.cashbackId);
    if (existing) return [existing];

    const stored = nameMap[selectionItem.cashbackId];
    if (!stored) return [];

    const name = language === "en" && stored.engName ? stored.engName : stored.name;
    return [
      {
        cashbackId: selectionItem.cashbackId,
        name,
        engName: stored.engName,
        totalSpent: 0,
        totalSaved: 0,
        spendOperations: 0,
      },
    ];
  });

  return {
    ...progress,
    items: selectedProgressItems,
  };
}

async function fetchDevCashbacks(
  period: string,
  language: string,
  progressItems: CashbackProgressItem[],
): Promise<DevCashback[]> {
  const [selection, recommendations] = await Promise.all([
    getSelectedCashbacks(period, language),
    getCashbacks(period, language),
  ]);

  const nameMap = new Map<string, string>();
  recommendations.items.forEach((item) => nameMap.set(item.cashbackId, item.name));
  progressItems.forEach((item) => nameMap.set(item.cashbackId, item.name));

  return recommendations.items.map((item) => ({
    cashbackId: item.cashbackId,
    name: nameMap.get(item.cashbackId) ?? item.name,
  }));
}

export function useClientDashboard(
  userId: string | null,
  period: string,
  language: string,
) {
  return useQuery({
    enabled: Boolean(userId),
    queryKey: clientQueryKeys.dashboard(userId ?? "anonymous", period, language),
    queryFn: () => fetchClientDashboard(userId ?? "anonymous", period, language),
    staleTime: 30_000,
  });
}

export function useClientDevtoolsCashbacks(
  userId: string | null,
  period: string,
  language: string,
  progressItems: CashbackProgressItem[],
  enabled: boolean,
) {
  return useQuery({
    enabled: enabled && Boolean(userId),
    queryKey: clientQueryKeys.devtoolsCashbacks(userId ?? "anonymous", period, language),
    queryFn: () => fetchDevCashbacks(period, language, progressItems),
    staleTime: 30_000,
  });
}

export function useSpendInCashbackMutation(
  userId: string | null,
  period: string,
  language: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    // Keep signature stable for call sites; userId is only used for query keys.
    mutationFn: ({
      amount,
      cashbackId,
    }: {
      amount: number;
      cashbackId: string;
    }) => spendInCashback(cashbackId, period, amount),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: clientQueryKeys.dashboard(userId ?? "anonymous", period, language),
        }),
        queryClient.invalidateQueries({
          queryKey: clientQueryKeys.devtoolsCashbacks(userId ?? "anonymous", period, language),
        }),
      ]);
    },
  });
}
