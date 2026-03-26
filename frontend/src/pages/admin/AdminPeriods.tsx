import { AppLayout } from "@/components/AppLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { SkeletonTable } from "@/components/Skeletons";
import { formatMoney } from "@/lib/format";
import { getAdminNav } from "./AdminDashboard";
import { useAdminPeriodsOverview } from "@/hooks/use-admin-queries";
import { useTranslation } from "react-i18next";
import {
  AdminStateBanner,
  AdminStateCard,
} from "@/components/AdminStateMessage";
import { isApiError } from "@/utils/apiError";
import { WifiOff, AlertTriangle } from "lucide-react";

export default function AdminPeriods() {
  const { t, i18n } = useTranslation();
  const adminNav = getAdminNav(t);
  const {
    data: periods = [],
    isLoading: loading,
    error,
    isError,
    refetch,
  } = useAdminPeriodsOverview();
  const showStateCard = isError && !loading && periods.length === 0;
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
  const locale = i18n.language === "en" ? "en-US" : "ru-RU";

  const formatPeriodLabel = (periodId: string) => {
    return new Date(`${periodId}-01T00:00:00.000Z`).toLocaleString(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  return (
    <AppLayout navItems={adminNav}>
      <div className="p-4 md:p-6 pt-14 md:pt-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className=" text-page-title text-t-text-primary">
            {t("periods.title")}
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
                className="h-10 px-4 rounded-xl bg-t-yellow text-t-yellow-text text-body  font-medium hover:bg-t-yellow-hover transition-colors"
              >
                {t("state.offline.action")}
              </button>
            }
          />
        ) : (
          <>
            {isError && periods.length > 0 ? (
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
              <SkeletonTable rows={3} variant="periods" />
            ) : (
              <div className="bg-card border border-t-border-primary rounded-2xl overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-t-border-primary">
                      <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                        {t("periods.tablePeriod")}
                      </th>
                      <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                        {t("periods.tableStatus")}
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3 hidden md:table-cell">
                        {t("periods.tableCashback")}
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3 hidden md:table-cell">
                        {t("periods.tableBudget")}
                      </th>
                      <th className="text-right text-caption text-t-text-secondary font-medium px-4 py-3 hidden md:table-cell">
                        {t("periods.tableSpent")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {periods.map((period) => (
                      <tr
                        key={period.id}
                        className="border-b border-t-border-secondary last:border-0"
                      >
                        <td className="px-4 py-3 text-body text-t-text-primary font-medium capitalize">
                          {formatPeriodLabel(period.id)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={period.status} />
                        </td>
                        <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums hidden md:table-cell">
                          {period.categoriesCount}
                        </td>
                        <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums hidden md:table-cell">
                          {formatMoney(period.totalBudget)}
                        </td>
                        <td className="px-4 py-3 text-body text-t-text-primary text-right tabular-nums hidden md:table-cell">
                          {formatMoney(period.totalSpent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
