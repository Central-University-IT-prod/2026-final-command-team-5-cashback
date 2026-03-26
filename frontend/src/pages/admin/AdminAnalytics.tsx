import { AppLayout } from "@/components/AppLayout";
import { SkeletonAdminAnalytics } from "@/components/Skeletons";
import { CategoryIcon } from "@/components/CategoryIcon";
import { TProgressBar } from "@/components/TProgressBar";
import { formatMoney } from "@/lib/format";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { getAdminNav } from "./AdminDashboard";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  ADMIN_DEFAULT_PERIOD,
  useAdminAnalytics,
} from "@/hooks/use-admin-queries";
import { useTranslation } from "react-i18next";
import { AdminStateCard } from "@/components/AdminStateMessage";
import { isApiError } from "@/utils/apiError";
import { WifiOff, AlertTriangle } from "lucide-react";

export default function AdminAnalytics() {
  const { t, i18n } = useTranslation();
  const adminNav = getAdminNav(t);
  const {
    data,
    isLoading: loading,
    isError,
    error,
    refetch,
  } = useAdminAnalytics(ADMIN_DEFAULT_PERIOD);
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

  if (loading) {
    return (
      <AppLayout navItems={adminNav}>
        <SkeletonAdminAnalytics />
      </AppLayout>
    );
  }
  if (isError || !data) {
    return (
      <AppLayout navItems={adminNav}>
        <div className="p-4 md:p-6 pt-14 md:pt-6">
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
        </div>
      </AppLayout>
    );
  }
  const localizedDistribution = data.clientDistribution.map((item) => ({
    ...item,
    categories: getLocalizedCashbackName(item, i18n.language),
  }));

  return (
    <AppLayout navItems={adminNav}>
      <div className="p-4 md:p-6 pt-14 md:pt-6">
        <h1 className="text-page-title text-t-text-primary mb-6">
          {t("analytics.title")}
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-[auto_auto_auto] gap-6">
          <div className="bg-card border border-t-border-primary rounded-2xl p-6 lg:row-span-2">
            <h2 className="text-section-title text-t-text-primary mb-1">
              {t("analytics.budgetUsage")}
            </h2>
            <p className="text-caption text-t-text-secondary mb-4">
              {t("analytics.periodHint")}
            </p>
            <div className="space-y-3">
              {data.budgetData.slice(0, 10).map((item) => (
                <div key={item.cashbackId}>
                  <div className="flex justify-between text-[16px] leading-[1.5] text-t-text-secondary mb-1">
                    <span className="flex items-center gap-2">
                      <CategoryIcon
                        iconKey={item.iconKey}
                        size={17}
                        strokeWidth={1.85}
                      />
                      {getLocalizedCashbackName(item, i18n.language)}
                    </span>
                    <span className="tabular-nums">
                      {formatMoney(item.spent)} / {item.pct}%
                    </span>
                  </div>
                  <TProgressBar value={item.pct} />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card border border-t-border-primary rounded-2xl p-6">
            <h2 className="text-section-title text-t-text-primary mb-4">
              {t("analytics.clientDistribution")}
            </h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={localizedDistribution}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border-primary))"
                />
                <XAxis
                  dataKey="categories"
                  tick={false}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "hsl(var(--text-secondary))", fontSize: 13 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--bg-primary))",
                    border: "1px solid hsl(var(--border-primary))",
                    borderRadius: "12px",
                    fontSize: 13,
                    color: "hsl(var(--text-primary))",
                  }}
                  labelStyle={{
                    color: "hsl(var(--text-primary))",
                    fontWeight: 600,
                  }}
                  itemStyle={{ color: "hsl(var(--text-primary))" }}
                  cursor={{ fill: "hsl(var(--bg-tertiary))", opacity: 0.6 }}
                  formatter={(value: number) => [
                    value.toLocaleString(
                      i18n.language === "en" ? "en-US" : "ru-RU",
                    ),
                    t("analytics.chartClients"),
                  ]}
                  labelFormatter={(value: string) => value}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {localizedDistribution.map((item) => (
                    <Cell
                      key={item.cashbackId ?? item.categories}
                      fill="hsl(47 100% 59%)"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-card border border-t-border-primary rounded-2xl p-6">
            <h2 className="text-section-title text-t-text-primary mb-1">
              {t("analytics.top5Conversion")}
            </h2>
            <p className="text-caption text-t-text-secondary mb-4">
              {t("analytics.conversionHint")}
            </p>
            <div className="space-y-3">
              {data.conversionTop.map((item, index) => (
                <div
                  key={item.cashbackId}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-t-bg-tertiary flex items-center justify-center text-[16px] leading-[1.5] font-medium text-t-text-secondary">
                      {index + 1}
                    </span>
                    <span className="flex items-center gap-2 text-[16px] leading-[1.5] text-t-text-primary">
                      <CategoryIcon
                        iconKey={item.iconKey}
                        size={17}
                        strokeWidth={1.85}
                      />
                      {getLocalizedCashbackName(item, i18n.language)}
                    </span>
                  </div>
                  <span className="text-[16px] leading-[1.5] font-medium text-t-success tabular-nums">
                    {item.conversionRate}%
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-card border border-t-border-primary rounded-2xl p-6 lg:col-span-2">
            <h2 className="text-section-title text-t-text-primary mb-1">
              {t("analytics.allTimeBudget")}
            </h2>
            <p className="text-caption text-t-text-secondary mb-4">
              {t("analytics.allTimeHint")}
            </p>
            <div className="space-y-3">
              {data.allTimeBudgetData.map((item) => {
                const max = data.allTimeBudgetData[0]?.totalSpent ?? 1;
                const pct =
                  max === 0 ? 0 : Math.round((item.totalSpent / max) * 100);
                return (
                  <div key={item.name}>
                    <div className="flex justify-between text-[16px] leading-[1.5] text-t-text-secondary mb-1">
                      <span className="flex items-center gap-2">
                        <CategoryIcon
                          iconKey={item.iconKey}
                          size={17}
                          strokeWidth={1.85}
                        />
                        {getLocalizedCashbackName(item, i18n.language)}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(item.totalSpent)}
                      </span>
                    </div>
                    <TProgressBar value={pct} />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-card border border-t-border-primary rounded-2xl p-6 lg:col-span-2">
            <h2 className="text-section-title text-t-text-primary mb-1">
              {t("analytics.desirability")}
            </h2>
            <p className="text-caption text-t-text-secondary mb-4">
              {t("analytics.desirabilityHint")}
            </p>
            <div className="space-y-3">
              {data.desirabilityData.map((item) => {
                const max = data.desirabilityData[0]?.meanScore ?? 1;
                const pct = max === 0 ? 0 : Math.round((item.meanScore / max) * 100);
                return (
                  <div key={item.cashbackId}>
                    <div className="flex justify-between text-[16px] leading-[1.5] text-t-text-secondary mb-1">
                      <span className="flex items-center gap-2">
                        <CategoryIcon
                          iconKey={item.iconKey}
                          size={17}
                          strokeWidth={1.85}
                        />
                        {getLocalizedCashbackName(item, i18n.language)}
                      </span>
                      <span className="tabular-nums">
                        {item.meanScore.toFixed(2)}
                      </span>
                    </div>
                    <TProgressBar value={pct} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
