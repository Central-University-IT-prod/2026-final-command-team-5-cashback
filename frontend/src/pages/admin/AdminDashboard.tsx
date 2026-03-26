import { AppLayout } from "@/components/AppLayout";
import { MetricCardSimple, MetricCard } from "@/components/MetricCard";
import { TProgressBar } from "@/components/TProgressBar";
import { StatusBadge } from "@/components/StatusBadge";
import {
  SkeletonMetricCardSimple,
  SkeletonMetricCardWithBar,
  SkeletonTable,
} from "@/components/Skeletons";
import { formatMoney, formatPct } from "@/lib/format";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { LayoutDashboard, Grid3X3, Calendar, TrendingUp } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { CategoryIcon } from "@/components/CategoryIcon";
import {
  ADMIN_DEFAULT_PERIOD,
  useAdminCashbacks,
} from "@/hooks/use-admin-queries";
import { useTranslation } from "react-i18next";
import {
  AdminStateBanner,
  AdminStateCard,
} from "@/components/AdminStateMessage";
import { isApiError } from "@/utils/apiError";
import { WifiOff, AlertTriangle } from "lucide-react";
import type {
  AdminSection,
  AdminCategoryDetailLocationState,
} from "./adminNavigation";

export function getAdminNav(t: (key: string) => string) {
  return [
    {
      section: "overview" satisfies AdminSection,
      label: t("nav.overview"),
      to: "/admin",
      end: true,
      icon: <LayoutDashboard size={20} strokeWidth={1.5} />,
    },
    {
      section: "categories" satisfies AdminSection,
      label: t("nav.categories"),
      to: "/admin/categories",
      icon: <Grid3X3 size={20} strokeWidth={1.5} />,
    },
    {
      section: "periods" satisfies AdminSection,
      label: t("nav.periods"),
      to: "/admin/periods",
      icon: <Calendar size={20} strokeWidth={1.5} />,
    },
    {
      section: "analytics" satisfies AdminSection,
      label: t("nav.analytics"),
      to: "/admin/analytics",
      icon: <TrendingUp size={20} strokeWidth={1.5} />,
    },
  ];
}

export default function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const adminNav = getAdminNav(t);
  const {
    data: cats = [],
    isLoading: loading,
    error,
    isError,
    refetch,
  } = useAdminCashbacks(ADMIN_DEFAULT_PERIOD);
  const navigate = useNavigate();
  const detailNavigationState: AdminCategoryDetailLocationState = {
    fromAdminSection: "overview",
    backTo: "/admin",
    period: ADMIN_DEFAULT_PERIOD,
  };

  const active = cats.filter((c) => c.status === "active");
  const totalBudget = active.reduce((s, c) => s + c.budget, 0);
  const totalSpent = active.reduce((s, c) => s + c.spent, 0);
  const usagePct =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const showStateCard = isError && !loading && cats.length === 0;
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

  return (
    <AppLayout navItems={adminNav}>
      <div className="p-4 md:p-6 pt-14 md:pt-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-page-title text-t-text-primary">
            {t("dashboard.title")}
          </h1>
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
            {isError && cats.length > 0 ? (
              <AdminStateBanner
                className="mb-6"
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
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                  <SkeletonMetricCardSimple />
                  <SkeletonMetricCardSimple />
                  <SkeletonMetricCardWithBar />
                  <SkeletonMetricCardSimple />
                </div>
                <SkeletonTable rows={7} variant="dashboard" />
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                  <MetricCardSimple
                    label={t("dashboard.totalBudget")}
                    value={formatMoney(totalBudget)}
                  />
                  <MetricCardSimple
                    label={t("dashboard.spent")}
                    value={formatMoney(totalSpent)}
                    valueColor="text-t-yellow"
                  />
                  <MetricCard>
                    <p className="text-caption text-t-text-secondary mb-1">
                      {t("dashboard.usage")}
                    </p>
                    <p className="text-big-number tabular-nums text-t-text-primary mb-2">
                      {usagePct}%
                    </p>
                    <TProgressBar value={usagePct} />
                  </MetricCard>
                  <MetricCardSimple
                    label={t("dashboard.activeCategories")}
                    value={active.length}
                  />
                </div>

                {/* Quick table */}
                <div className="bg-card border border-t-border-primary rounded-2xl overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-t-border-primary">
                        <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                          {t("dashboard.tableCategory")}
                        </th>
                        <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3 hidden md:table-cell">
                          {t("dashboard.tableRate")}
                        </th>
                        <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3 hidden md:table-cell">
                          {t("dashboard.tableBudget")}
                        </th>
                        <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3 hidden md:table-cell">
                          {t("dashboard.tableSpent")}
                        </th>
                        <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                          {t("dashboard.tableUsage")}
                        </th>
                        <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3">
                          {t("dashboard.tableStatus")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {cats.slice(0, 7).map((cat) => {
                        const pct = Math.round((cat.spent / cat.budget) * 100);
                        const localizedName = getLocalizedCashbackName(
                          cat,
                          i18n.language,
                        );
                        return (
                          <tr
                            key={cat.id}
                            onClick={() =>
                              navigate(`/admin/categories/${cat.id}`, {
                                state: detailNavigationState,
                              })
                            }
                            className="border-b border-t-border-secondary last:border-0 cursor-pointer hover:bg-t-bg-secondary transition-colors"
                          >
                            <td className="px-4 py-3 text-body text-t-text-primary">
                              <span className="mr-2 inline-flex align-middle text-t-text-secondary">
                                <CategoryIcon iconKey={cat.iconKey} />
                              </span>
                              {localizedName}
                            </td>
                            <td className="px-4 py-3 text-body text-t-yellow text-right tabular-nums hidden md:table-cell">
                              {formatPct(cat.defaultRate)}
                            </td>
                            <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums hidden md:table-cell">
                              {formatMoney(cat.budget)}
                            </td>
                            <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums hidden md:table-cell">
                              {formatMoney(cat.spent)}
                            </td>
                            <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums">
                              {pct}%
                            </td>
                            <td className="px-4 py-3 text-right">
                              <StatusBadge status={cat.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
