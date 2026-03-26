import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { SkeletonTable } from "@/components/Skeletons";
import { EmptyState } from "@/components/EmptyState";
import { formatMoney, formatPct } from "@/lib/format";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { getAdminNav } from "./AdminDashboard";
import { ArrowDown, ArrowUp, FileStack, Plus, Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ActionBar,
  ActionBarClose,
  ActionBarGroup,
  ActionBarItem,
  ActionBarSelection,
  ActionBarSeparator,
} from "@/components/ui/action-bar";
import {
  ADMIN_DEFAULT_PERIOD,
  useAdminCashbacks,
  useChangeCashbackStatusMutation,
  useAdminPeriodsOverview,
} from "@/hooks/use-admin-queries";
import { useTranslation } from "react-i18next";
import {
  AdminStateBanner,
  AdminStateCard,
} from "@/components/AdminStateMessage";
import { isApiError } from "@/utils/apiError";
import { WifiOff, AlertTriangle } from "lucide-react";
import type { AdminCategoryDetailLocationState } from "./adminNavigation";

const statuses = ["draft", "active", "paused", "archived"] as const;
const PAGE_SIZE = 20;

type SortKey =
  | "cashback"
  | "rate"
  | "budget"
  | "spent"
  | "usage"
  | "status"
  | "selections";
type SortDir = "asc" | "desc";

export default function AdminCategories() {
  const { t, i18n } = useTranslation();
  const adminNav = getAdminNav(t);
  const { data: periodOptions = [] } = useAdminPeriodsOverview();
  const [period, setPeriod] = useState(ADMIN_DEFAULT_PERIOD);

  const { data: cashbacks = [], isLoading: loading, error, isError, refetch } =
    useAdminCashbacks(period);
  const statusMutation = useChangeCashbackStatusMutation(period);
  const statusChanging = statusMutation.isPending;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    Set<(typeof statuses)[number]>
  >(new Set());
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({
    key: "cashback",
    dir: "asc",
  });

  const [actionBarPortal, setActionBarPortal] = useState<Element | null>(null);

  const navigate = useNavigate();
  const detailNavigationState: AdminCategoryDetailLocationState = {
    fromAdminSection: "categories",
    backTo: "/admin/categories",
    period,
  };

  useEffect(() => {
    setActionBarPortal(document.querySelector("main"));
  }, []);

  const filtered = useMemo(() => {
    return cashbacks.filter((cashback) => {
      if (statusFilter.size > 0 && !statusFilter.has(cashback.status)) {
        return false;
      }

      const haystack =
        `${cashback.name} ${cashback.engName ?? ""}`.toLowerCase();
      if (search && !haystack.includes(search.toLowerCase())) {
        return false;
      }

      return true;
    });
  }, [cashbacks, search, statusFilter]);

  const sorted = useMemo(() => {
    const statusOrder = new Map<(typeof statuses)[number], number>(
      statuses.map((s, index) => [s, index]),
    );

    const rows = filtered.map((item, index) => ({ item, index }));
    rows.sort((left, right) => {
      const a = left.item;

      const b = right.item;

      const compareNum = (x: number, y: number) =>
        x === y ? 0 : x < y ? -1 : 1;
      const compareStr = (x: string, y: string) =>
        x.localeCompare(y, undefined, { sensitivity: "base" });

      let cmp = 0;
      switch (sort.key) {
        case "cashback": {
          const nameA = getLocalizedCashbackName(a, i18n.language);
          const nameB = getLocalizedCashbackName(b, i18n.language);
          cmp = compareStr(nameA, nameB);
          break;
        }
        case "rate":
          cmp = compareNum(a.defaultRate, b.defaultRate);
          break;
        case "budget":
          cmp = compareNum(a.budget, b.budget);
          break;
        case "spent":
          cmp = compareNum(a.spent, b.spent);
          break;
        case "usage": {
          const usageA = a.budget === 0 ? 0 : a.spent / a.budget;
          const usageB = b.budget === 0 ? 0 : b.spent / b.budget;
          cmp = compareNum(usageA, usageB);
          break;
        }
        case "status":
          cmp = compareNum(
            statusOrder.get(a.status) ?? 0,
            statusOrder.get(b.status) ?? 0,
          );
          break;
        case "selections":
          cmp = compareNum(a.clientsSelected, b.clientsSelected);
          break;
        default:
          cmp = 0;
      }

      if (cmp === 0) {
        cmp = compareNum(left.index, right.index);
      }
      return sort.dir === "asc" ? cmp : -cmp;
    });

    return rows.map((row) => row.item);
  }, [filtered, i18n.language, sort.dir, sort.key]);

  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const showStateCard = isError && !loading && cashbacks.length === 0;
  const isOffline = isApiError(error) && error.i18nKey === "errors.offline";
  const bannerTitle = isOffline
    ? t("state.offline.title")
    : t("state.error.title");
  const bannerBody = isOffline
    ? t("state.offline.body")
    : t("state.error.body");
  const bannerIcon = isOffline ? (
    <WifiOff size={18} />
  ) : (
    <AlertTriangle size={18} />
  );

  const toggleSort = (key: SortKey) => {
    setSort((previous) => {
      if (previous.key !== key) {
        return { key, dir: "asc" };
      }
      return { key, dir: previous.dir === "asc" ? "desc" : "asc" };
    });
    setPage(0);
  };

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sort.key !== k) {
      return (
        <ArrowUp
          size={14}
          className="opacity-0 group-hover:opacity-50 transition-opacity"
        />
      );
    }
    return sort.dir === "asc" ? <ArrowUp size={14} /> : <ArrowDown size={14} />;
  };

  const toggleStatus = (status: (typeof statuses)[number]) => {
    setStatusFilter((previous) => {
      const next = new Set(previous);
      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
    setPage(0);
  };

  const getStatusLabel = (status: (typeof statuses)[number]) => {
    return t(`status.${status}`);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const bulkAction = async (status: (typeof statuses)[number]) => {
    const currentById = new Map(
      cashbacks.map((item) => [item.id, item] as const),
    );
    for (const cashbackId of selectedIds) {
      const current = currentById.get(cashbackId);
      if (current?.status === status) {
        continue;
      }
      await statusMutation.mutateAsync({
        cashbackId,
        status,
        reason: "Bulk status change from list",
      });
    }

    setSelectedIds(new Set());
  };

  return (
    <AppLayout navItems={adminNav}>
      <div className="p-4 md:p-6 pt-14 md:pt-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-page-title text-t-text-primary">
            {t("categories.title")}
          </h1>
          <button
            onClick={() => navigate("/admin/categories/new")}
            className="flex items-center gap-2 h-10 px-4 bg-t-yellow text-t-yellow-text rounded-xl text-body font-medium hover:bg-t-yellow-hover transition-colors"
          >
            <Plus size={18} />
            {t("categories.create")}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <select
            value={period}
            onChange={(event) => {
              setPeriod(event.target.value);
              setPage(0);
            }}
            className="h-10 px-3 bg-t-bg-secondary border border-t-border-primary rounded-lg text-body text-t-text-primary"
          >
            {(periodOptions.length > 0
              ? periodOptions
              : [{ id: ADMIN_DEFAULT_PERIOD, label: ADMIN_DEFAULT_PERIOD }]
            ).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label ?? p.id}
              </option>
            ))}
          </select>

          {statuses.map((status) => (
            <button
              key={status}
              onClick={() => toggleStatus(status)}
              className={`px-3 py-1.5 rounded-lg text-caption font-medium transition-colors ${
                statusFilter.has(status)
                  ? "bg-t-yellow text-t-yellow-text"
                  : "bg-t-bg-tertiary text-t-text-secondary hover:text-t-text-primary"
              }`}
            >
              {getStatusLabel(status)}
            </button>
          ))}
          <div className="flex-1" />
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-t-text-tertiary"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder={t("categories.searchPlaceholder")}
              className="h-9 pl-9 pr-3 bg-t-bg-secondary border border-t-border-primary rounded-xl text-caption text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none w-56"
            />
          </div>
        </div>

        {showStateCard ? (
          <AdminStateCard
            title={bannerTitle}
            description={bannerBody}
            icon={bannerIcon}
            action={
              <button
                onClick={() => refetch()}
                className="h-10 px-4 rounded-xl bg-t-yellow text-t-yellow-text text-body font-medium hover:bg-t-yellow-hover transition-colors"
              >
                {t("state.offline.action")}
              </button>
            }
          />
        ) : (
          <>
            {isError && cashbacks.length > 0 ? (
              <AdminStateBanner
                className="mb-4"
                title={bannerTitle}
                description={bannerBody}
                icon={bannerIcon}
                action={
                  <button
                    onClick={() => refetch()}
                    className="h-9 px-4 rounded-xl bg-t-yellow text-t-yellow-text text-caption font-medium hover:bg-t-yellow-hover transition-colors"
                  >
                    {t("state.offline.action")}
                  </button>
                }
              />
            ) : null}
            {loading ? (
              <SkeletonTable rows={10} variant="categories" />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<FileStack size={28} strokeWidth={1.75} />}
                title={t("categories.empty")}
                action={
                  <button
                    onClick={() => navigate("/admin/categories/new")}
                    className="text-body text-t-blue hover:underline"
                  >
                    {t("categories.createFirst")}
                  </button>
                }
              />
            ) : (
              <div className="bg-card border border-t-border-primary rounded-2xl overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead>
                    <tr className="border-b border-t-border-primary">
                      <th className="w-10 px-4 py-3">
                        <Checkbox
                          aria-label="Select all"
                          className="h-5 w-5 rounded-sm"
                          checked={
                            paged.length === 0
                              ? false
                              : paged.every((item) => selectedIds.has(item.id))
                                ? true
                                : paged.some((item) => selectedIds.has(item.id))
                                  ? "indeterminate"
                                  : false
                          }
                          onCheckedChange={(checked) => {
                            const shouldSelect = checked === true;
                            setSelectedIds((previous) => {
                              const next = new Set(previous);
                              paged.forEach((item) => {
                                if (shouldSelect) {
                                  next.add(item.id);
                                } else {
                                  next.delete(item.id);
                                }
                              });
                              return next;
                            });
                          }}
                          onClick={(event) => event.stopPropagation()}
                        />
                      </th>
                      <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("cashback")}
                          className="group inline-flex items-center gap-1 hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableCashback")}
                          <SortIcon k="cashback" />
                        </button>
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("rate")}
                          className="group inline-flex items-center justify-end gap-1 w-full hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableRate")}
                          <SortIcon k="rate" />
                        </button>
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("budget")}
                          className="group inline-flex items-center justify-end gap-1 w-full hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableBudget")}
                          <SortIcon k="budget" />
                        </button>
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("spent")}
                          className="group inline-flex items-center justify-end gap-1 w-full hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableSpent")}
                          <SortIcon k="spent" />
                        </button>
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("usage")}
                          className="group inline-flex items-center justify-end gap-1 w-full hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableUsage")}
                          <SortIcon k="usage" />
                        </button>
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("status")}
                          className="group inline-flex items-center justify-end gap-1 w-full hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableStatus")}
                          <SortIcon k="status" />
                        </button>
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("selections")}
                          className="group inline-flex items-center justify-end gap-1 w-full hover:text-t-text-primary transition-colors"
                        >
                          {t("categories.tableSelections")}
                          <SortIcon k="selections" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((cashback) => {
                      const pct =
                        cashback.budget === 0
                          ? 0
                          : Math.round(
                              (cashback.spent / cashback.budget) * 100,
                            );
                      const localizedName = getLocalizedCashbackName(
                        cashback,
                        i18n.language,
                      );
                      return (
                        <tr
                          key={cashback.id}
                          className="border-b border-t-border-secondary last:border-0 hover:bg-t-bg-secondary transition-colors cursor-pointer"
                          onClick={() =>
                            navigate(`/admin/categories/${cashback.id}`, {
                              state: detailNavigationState,
                            })
                          }
                        >
                          <td
                            className="px-4 py-3"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Checkbox
                              aria-label="Select cashback"
                              className="h-5 w-5 rounded-sm"
                              checked={selectedIds.has(cashback.id)}
                              onCheckedChange={() => toggleSelect(cashback.id)}
                              onClick={(event) => event.stopPropagation()}
                            />
                          </td>
                          <td className="px-4 py-3 text-body text-t-text-primary">
                            <span className="mr-2 inline-flex align-middle text-t-text-secondary">
                              <CategoryIcon iconKey={cashback.iconKey} />
                            </span>
                            <span className="font-medium">{localizedName}</span>
                          </td>
                          <td className="px-4 py-3 text-body text-t-yellow text-right tabular-nums">
                            {formatPct(cashback.defaultRate)}
                          </td>
                          <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums">
                            {formatMoney(cashback.budget)}
                          </td>
                          <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums">
                            {formatMoney(cashback.spent)}
                          </td>
                          <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums">
                            {pct}%
                          </td>
                          <td className="px-4 py-3 text-right">
                            <StatusBadge status={cashback.status} />
                          </td>
                          <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums">
                            {cashback.clientsSelected.toLocaleString(
                              i18n.language === "en" ? "en-US" : "ru-RU",
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && !loading ? (
              <div className="flex justify-center gap-2 mt-4">
                {Array.from({ length: totalPages }).map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setPage(index)}
                    className={`w-9 h-9 rounded-lg text-caption font-medium transition-colors ${
                      page === index
                        ? "bg-t-yellow text-t-yellow-text"
                        : "bg-t-bg-tertiary text-t-text-secondary hover:text-t-text-primary"
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            ) : null}
          </>
        )}

        <ActionBar
          open={selectedIds.size > 0}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedIds(new Set());
            }
          }}
          side="bottom"
          align="center"
          portalContainer={actionBarPortal}
          className="bg-t-bg-secondary border border-t-border-primary shadow-2xl ring-1 ring-t-border-primary/70 w-[calc(100%-2rem)] max-w-[calc(100%-2rem)] md:w-auto md:max-w-none flex-wrap justify-center animate-none"
        >
          <ActionBarSelection className="border-t-border-primary bg-t-bg-tertiary text-t-text-primary">
            {t("categories.selected", { count: selectedIds.size })}
          </ActionBarSelection>
          <ActionBarSeparator className="bg-t-border-primary/60" />
          <ActionBarGroup className="gap-1.5">
            <ActionBarItem
              onClick={() => bulkAction("active")}
              disabled={statusChanging}
              className="bg-badge-green-bg text-badge-green-text hover:bg-badge-green-bg/90"
            >
              {t("categories.activate")}
            </ActionBarItem>
            <ActionBarItem
              onClick={() => bulkAction("paused")}
              disabled={statusChanging}
              className="bg-t-bg-secondary text-t-text-primary border border-t-border-primary shadow-sm hover:bg-t-bg-tertiary"
            >
              {t("categories.pause")}
            </ActionBarItem>
            <ActionBarItem
              onClick={() => bulkAction("archived")}
              disabled={statusChanging}
              className="bg-badge-gray-bg text-badge-gray-text hover:bg-badge-gray-bg/90"
            >
              {t("categories.archive")}
            </ActionBarItem>
          </ActionBarGroup>
          <ActionBarClose
            aria-label={t("categories.clearSelection")}
            onClick={() => setSelectedIds(new Set())}
            className="ml-1 text-t-text-secondary hover:text-t-text-primary"
          >
            <X size={16} />
          </ActionBarClose>
        </ActionBar>
      </div>
    </AppLayout>
  );
}
