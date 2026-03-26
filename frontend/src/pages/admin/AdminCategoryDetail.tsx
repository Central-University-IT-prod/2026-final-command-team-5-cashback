import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AppLayout } from "@/components/AppLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { TProgressBar } from "@/components/TProgressBar";
import { MetricCardSimple } from "@/components/MetricCard";
import { SkeletonAdminCategoryDetail } from "@/components/Skeletons";
import { ConfirmModal } from "@/components/ConfirmModal";
import { formatMoney } from "@/lib/format";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { getAdminNav } from "./AdminDashboard";
import { ArrowLeft, Pause, Play, Archive, TriangleAlert, PencilLine, X } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import {
  ADMIN_DEFAULT_PERIOD,
  useAdminCashbackDetail,
  useChangeCashbackStatusMutation,
  useUpdateCashbackMutation,
  useUpsertCashbackBudgetMutation,
} from "@/hooks/use-admin-queries";
import { useTranslation } from "react-i18next";
import type { AdminCategoryDetailLocationState } from "./adminNavigation";
import { categoryIconOptions, getCategoryIconKeyFromUrl } from "@/lib/categoryIcons";
import type { CashbackPatchRequest } from "@/api/adminApi";

function buildIconUrl(iconKey: string) {
  return `https://static.cashback.local/icons/emoji-${encodeURIComponent(iconKey)}.svg`;
}

function buildEditSchema(t: (key: string) => string) {
  return z
    .object({
      name: z
        .string()
        .min(1, t("categoryForm.validationRequired"))
        .max(80, t("categoryForm.validationMax80")),
      engName: z.string().max(80, t("categoryForm.validationMax80")).optional(),
      subtitle: z.string().max(140, t("categoryForm.validationMax140")).optional(),
      iconKey: z.string().min(1, t("categoryForm.validationSelectIcon")),
      cashbackPercentMin: z.coerce
        .number()
        .min(0, t("categoryForm.validationMin0"))
        .max(100, t("categoryForm.validationMax100")),
      cashbackPercentMax: z.coerce
        .number()
        .min(0, t("categoryForm.validationMin0"))
        .max(100, t("categoryForm.validationMax100")),
      cashbackPercentDefault: z.coerce
        .number()
        .min(0, t("categoryForm.validationMin0"))
        .max(100, t("categoryForm.validationMax100")),
      budgetLimit: z.coerce
        .number()
        .positive(t("categoryForm.validationBudgetPositive")),
      hardCap: z.boolean(),
    })
    .superRefine((data, ctx) => {
      if (data.cashbackPercentMin > data.cashbackPercentMax) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t("categoryForm.validationMinMax"),
          path: ["cashbackPercentMin"],
        });
      }

      if (
        data.cashbackPercentDefault < data.cashbackPercentMin ||
        data.cashbackPercentDefault > data.cashbackPercentMax
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t("categoryForm.validationDefault"),
          path: ["cashbackPercentDefault"],
        });
      }
    });
}

export default function AdminCategoryDetail() {
  const { t, i18n } = useTranslation();
  const adminNav = getAdminNav(t);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as AdminCategoryDetailLocationState | null;
  const activeSection = locationState?.fromAdminSection ?? "categories";
  const backTo = locationState?.backTo ?? "/admin/categories";
  const { data, isLoading } = useAdminCashbackDetail(id, ADMIN_DEFAULT_PERIOD);
  const statusMutation = useChangeCashbackStatusMutation(ADMIN_DEFAULT_PERIOD);
  const updateMutation = useUpdateCashbackMutation(ADMIN_DEFAULT_PERIOD);
  const budgetMutation = useUpsertCashbackBudgetMutation(ADMIN_DEFAULT_PERIOD);
  const statusChanging = statusMutation.isPending;
  const editingBusy = updateMutation.isPending || budgetMutation.isPending;
  const [editing, setEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    status: "active" | "paused" | "archived";
    label: string;
  } | null>(null);

  const schema = useMemo(() => buildEditSchema(t), [t]);
  type EditFormValues = z.infer<typeof schema>;

  const form = useForm<EditFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      engName: "",
      subtitle: "",
      iconKey: categoryIconOptions[0] ?? "\u{1F4CB}",
      cashbackPercentMin: 0,
      cashbackPercentMax: 0,
      cashbackPercentDefault: 0,
      budgetLimit: 0,
      hardCap: true,
    },
    mode: "onChange",
  });

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors, isDirty },
  } = form;

  const watchedIconKey = watch("iconKey");

  const getResetValues = useCallback(() => {
    if (!data) {
      return null;
    }

    const resolvedIconKey =
      getCategoryIconKeyFromUrl(data.cashback.iconUrl) ??
      data.vm.iconKey ??
      categoryIconOptions[0] ??
      "\u{1F4CB}";

    return {
      name: data.cashback.name ?? "",
      engName: data.cashback.engName ?? "",
      subtitle: data.cashback.subtitle ?? "",
      iconKey: resolvedIconKey,
      cashbackPercentMin: data.cashback.cashbackPercentMin,
      cashbackPercentMax: data.cashback.cashbackPercentMax,
      cashbackPercentDefault: data.cashback.cashbackPercentDefault,
      budgetLimit: data.cashback.budget?.budgetLimit ?? data.vm.budget ?? 0,
      hardCap: data.cashback.budget?.hardCap ?? data.vm.hardCap ?? true,
    } satisfies EditFormValues;
  }, [data]);

  useEffect(() => {
    const next = getResetValues();
    if (!next) return;
    reset(next);
  }, [getResetValues, reset]);

  const handleStatusChange = async (
    status: "active" | "paused" | "archived",
  ) => {
    if (!id) {
      return;
    }

    if (data?.vm.status === status) {
      setConfirmAction(null);
      return;
    }

    await statusMutation.mutateAsync({
      cashbackId: id,
      status,
      reason: "Status changed from cashback card",
    });
    setConfirmAction(null);
  };

  if (isLoading) {
    return (
      <AppLayout navItems={adminNav} activeSection={activeSection}>
        <SkeletonAdminCategoryDetail />
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout navItems={adminNav} activeSection={activeSection}>
        <div className="p-6  text-t-text-primary">
          {t("categoryDetail.notFound")}
        </div>
      </AppLayout>
    );
  }

  const { vm, stats, history } = data;
  const pct = vm.budget === 0 ? 0 : Math.round((vm.spent / vm.budget) * 100);
  const avgGmv =
    vm.clientsActive > 0 ? Math.round(stats.gmvFact / vm.clientsActive) : 0;
  const avgCashback =
    vm.clientsActive > 0 ? Math.round(vm.spent / vm.clientsActive) : 0;
  const conversionPct =
    vm.clientsSelected > 0
      ? Math.round((vm.clientsActive / vm.clientsSelected) * 100)
      : 0;

  const locale = i18n.language === "en" ? "en-US" : "ru-RU";
  const localizedName = getLocalizedCashbackName(vm, i18n.language);

  const onSubmitEdit = handleSubmit(async (values) => {
    if (!id) {
      return;
    }

    const payload: CashbackPatchRequest = {
      name: values.name.trim(),
      engName: values.engName?.trim() ? values.engName.trim() : undefined,
      subtitle: values.subtitle?.trim() ? values.subtitle.trim() : undefined,
      iconUrl: buildIconUrl(values.iconKey),
      cashbackPercentMin: values.cashbackPercentMin,
      cashbackPercentMax: values.cashbackPercentMax,
      cashbackPercentDefault: values.cashbackPercentDefault,
    };

    const currentBudget = data.cashback.budget ?? undefined;
    const shouldUpsertBudget =
      values.budgetLimit !== (currentBudget?.budgetLimit ?? vm.budget ?? 0) ||
      values.hardCap !== (currentBudget?.hardCap ?? vm.hardCap ?? true);

    const shouldUpdateCashback =
      payload.name !== data.cashback.name ||
      payload.engName !== data.cashback.engName ||
      payload.subtitle !== data.cashback.subtitle ||
      payload.iconUrl !== data.cashback.iconUrl ||
      payload.cashbackPercentMin !== data.cashback.cashbackPercentMin ||
      payload.cashbackPercentMax !== data.cashback.cashbackPercentMax ||
      payload.cashbackPercentDefault !== data.cashback.cashbackPercentDefault;

    if (!shouldUpdateCashback && !shouldUpsertBudget) {
      setEditing(false);
      return;
    }

    if (shouldUpdateCashback) {
      await updateMutation.mutateAsync({ cashbackId: id, payload });
    }

    if (shouldUpsertBudget) {
      await budgetMutation.mutateAsync({
        cashbackId: id,
        payload: {
          period: data.cashback.period,
          budgetLimit: values.budgetLimit,
          hardCap: values.hardCap,
        },
      });
    }

    setEditing(false);
  });

  return (
    <AppLayout navItems={adminNav} activeSection={activeSection}>
      <div className="p-4  md:p-6 pt-14 md:pt-6 ">
        <button
          onClick={() => navigate(backTo)}
          className="flex  items-center gap-2 text-body text-t-text-secondary hover:text-t-text-primary mb-4 transition-colors"
        >
          <ArrowLeft size={18} />
          {t("categoryDetail.back")}
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-t-bg-secondary text-t-text-primary">
              <CategoryIcon iconKey={editing ? watchedIconKey : vm.iconKey} size={28} strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="mb-1 text-page-title text-t-text-primary">
                {localizedName}
              </h1>
              <StatusBadge status={vm.status} />
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (editingBusy) return;
                if (editing) {
                  setEditing(false);
                  reset();
                } else {
                  const next = getResetValues();
                  if (next) {
                    reset(next);
                  }
                  setEditing(true);
                }
              }}
              className="h-10 px-4 bg-card border border-t-border-primary text-t-text-secondary rounded-xl text-caption font-medium flex items-center gap-2 hover:bg-t-bg-secondary hover:text-t-text-primary transition-colors"
              disabled={editingBusy}
            >
              {editing ? <X size={16} /> : <PencilLine size={16} />}
              {editing ? t("common.cancel") : t("categoryForm.editTitle")}
            </button>
            {vm.status === "active" ? (
              <button
                onClick={() =>
                  !statusChanging &&
                  setConfirmAction({
                    status: "paused",
                    label: t("categoryDetail.pauseConfirm"),
                  })
                }
                className="h-10 px-4 bg-badge-yellow-bg text-badge-yellow-text rounded-xl text-caption font-medium flex items-center gap-2"
                disabled={statusChanging}
              >
                <Pause size={16} />
                {t("categoryDetail.pause")}
              </button>
            ) : vm.status === "paused" ||
              vm.status === "draft" ||
              vm.status === "archived" ? (
              <button
                onClick={() =>
                  !statusChanging &&
                  setConfirmAction({
                    status: "active",
                    label: t("categoryDetail.activateConfirm"),
                  })
                }
                className="h-10 px-4 bg-badge-green-bg text-badge-green-text rounded-xl text-caption font-medium flex items-center gap-2"
                disabled={statusChanging}
              >
                <Play size={16} />
                {t("categoryDetail.activate")}
              </button>
            ) : null}
            {vm.status !== "archived" && (
              <button
                onClick={() =>
                  !statusChanging &&
                  setConfirmAction({
                    status: "archived",
                    label: t("categoryDetail.archiveConfirm"),
                  })
                }
                className="h-10 px-4 bg-badge-gray-bg text-badge-gray-text rounded-xl text-caption font-medium flex items-center gap-2"
                disabled={statusChanging}
              >
                <Archive size={16} />
                {t("categoryDetail.archive")}
              </button>
            )}
          </div>
        </div>

        {editing ? (
          <div className="bg-card border border-t-border-primary rounded-2xl p-6 mb-6">
            <form onSubmit={onSubmitEdit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-caption text-t-text-secondary mb-1.5 block">
                    {t("categoryForm.nameRuLabel")}
                  </label>
                  <input
                    {...register("name")}
                    className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    placeholder={t("categoryForm.nameRuPlaceholder")}
                  />
                  {errors.name && (
                    <p className="text-caption text-t-danger mt-1">
                      {errors.name.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-caption text-t-text-secondary mb-1.5 block">
                    {t("categoryForm.nameEnLabel")}
                  </label>
                  <input
                    {...register("engName")}
                    className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    placeholder={t("categoryForm.nameEnPlaceholder")}
                  />
                  {errors.engName && (
                    <p className="text-caption text-t-danger mt-1">
                      {errors.engName.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="text-caption text-t-text-secondary mb-1.5 block">
                  {t("categoryForm.subtitlePlaceholder")}
                </label>
                <input
                  {...register("subtitle")}
                  className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                  placeholder={t("categoryForm.subtitlePlaceholder")}
                />
                {errors.subtitle && (
                  <p className="text-caption text-t-danger mt-1">
                    {errors.subtitle.message}
                  </p>
                )}
              </div>

              <div>
                <p className="text-caption text-t-text-secondary mb-2">
                  {t("categoryForm.iconLabel")}
                </p>
                <div className="flex flex-wrap gap-1">
                  {categoryIconOptions.map((option) => (
                    <button
                      type="button"
                      key={option}
                      onClick={() =>
                        setValue("iconKey", option, { shouldValidate: true, shouldDirty: true })
                      }
                      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                        watchedIconKey === option
                          ? "bg-t-yellow text-t-yellow-text shadow-[0_0_12px_hsl(var(--accent-yellow)/0.4)]"
                          : "bg-t-bg-secondary text-t-text-secondary hover:bg-t-bg-tertiary"
                      }`}
                    >
                      <CategoryIcon iconKey={option} size={16} strokeWidth={1.9} />
                    </button>
                  ))}
                </div>
                {errors.iconKey && (
                  <p className="text-caption text-t-danger mt-1">
                    {errors.iconKey.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-caption text-t-text-secondary mb-1.5 block">
                    {t("categoryForm.minPercent")}
                  </label>
                  <input
                    {...register("cashbackPercentMin")}
                    type="number"
                    className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    placeholder={t("categoryForm.minPercent")}
                  />
                  {errors.cashbackPercentMin && (
                    <p className="text-caption text-t-danger mt-1">
                      {errors.cashbackPercentMin.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-caption text-t-text-secondary mb-1.5 block">
                    {t("categoryForm.maxPercent")}
                  </label>
                  <input
                    {...register("cashbackPercentMax")}
                    type="number"
                    className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    placeholder={t("categoryForm.maxPercent")}
                  />
                  {errors.cashbackPercentMax && (
                    <p className="text-caption text-t-danger mt-1">
                      {errors.cashbackPercentMax.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-caption text-t-text-secondary mb-1.5 block">
                    {t("categoryForm.defaultPercent")}
                  </label>
                  <input
                    {...register("cashbackPercentDefault")}
                    type="number"
                    className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    placeholder={t("categoryForm.defaultPercent")}
                  />
                  {errors.cashbackPercentDefault && (
                    <p className="text-caption text-t-danger mt-1">
                      {errors.cashbackPercentDefault.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="text-caption text-t-text-secondary mb-1.5 block">
                    {t("categoryForm.budgetPlaceholder")}
                  </label>
                  <input
                    {...register("budgetLimit")}
                    type="number"
                    className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    placeholder={t("categoryForm.budgetPlaceholder")}
                  />
                  {errors.budgetLimit && (
                    <p className="text-caption text-t-danger mt-1">
                      {errors.budgetLimit.message}
                    </p>
                  )}
                </div>
                <label className="flex items-center gap-3 h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary">
                  <input
                    type="checkbox"
                    {...register("hardCap")}
                    className="h-4 w-4 rounded border-t-border-primary"
                  />
                  <span>{t("categoryForm.hardCap")}</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (editingBusy) return;
                    setEditing(false);
                    reset();
                  }}
                  className="h-10 px-4 bg-card border border-t-border-primary text-t-text-secondary rounded-xl text-caption font-medium hover:bg-t-bg-secondary hover:text-t-text-primary transition-colors"
                  disabled={editingBusy}
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={editingBusy || !isDirty}
                  className="h-10 px-4 bg-t-yellow text-t-yellow-text rounded-xl text-caption font-medium hover:bg-t-yellow-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {editingBusy ? t("common.loading") : t("categoryForm.save")}
                </button>
              </div>
            </form>
          </div>
        ) : null}

        <div className="bg-card border border-t-border-primary rounded-2xl p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-3">
            <div>
              <p className="text-caption text-t-text-secondary">
                {t("categoryDetail.spentFromBudget")}
              </p>
              <p className="text-section-title text-t-text-primary tabular-nums">
                {formatMoney(vm.spent)}{" "}
                <span className="text-caption text-t-text-secondary">
                  {t("categoryDetail.of")} {formatMoney(vm.budget)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-caption text-t-text-secondary">
              {t("categoryDetail.budgetStatus", { state: vm.budgetState })}
            </span>
          </div>
          <TProgressBar value={pct} />
          {pct >= 80 && (
            <div className="mt-3 p-3 bg-badge-red-bg rounded-xl">
              <p className="flex items-center gap-2 text-caption text-badge-red-text font-medium">
                <TriangleAlert size={16} strokeWidth={1.9} />
                {t("categoryDetail.budgetAlmostExhausted")}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <MetricCardSimple
            label={t("categoryDetail.selectedCashback")}
            value={vm.clientsSelected.toLocaleString(locale)}
          />
          <MetricCardSimple
            label={t("categoryDetail.withPurchases")}
            value={`${vm.clientsActive.toLocaleString(locale)} (${conversionPct}%)`}
          />
          <MetricCardSimple
            label={t("categoryDetail.avgGmv")}
            value={formatMoney(avgGmv)}
          />
          <MetricCardSimple
            label={t("categoryDetail.avgCashback")}
            value={formatMoney(avgCashback)}
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <MetricCardSimple
            label={t("categoryDetail.impressions")}
            value={stats.impressions.toLocaleString(locale)}
          />
          <MetricCardSimple
            label={t("categoryDetail.selections")}
            value={stats.selections.toLocaleString(locale)}
          />
          <MetricCardSimple
            label={t("categoryDetail.operations")}
            value={stats.spendOperations.toLocaleString(locale)}
          />
          <MetricCardSimple
            label={t("categoryDetail.gmvActual")}
            value={formatMoney(stats.gmvFact)}
          />
        </div>

        <h2 className="text-section-title text-t-text-primary mb-3">
          {t("categoryDetail.auditLog")}
        </h2>
        <div className="bg-card border border-t-border-primary rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-t-border-primary">
                <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                  {t("categoryDetail.tableDate")}
                </th>
                <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                  {t("categoryDetail.tableAction")}
                </th>
                <th className="text-left text-caption text-t-text-secondary font-medium px-4 py-3">
                  {t("categoryDetail.tableAuthor")}
                </th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry, index) => (
                <tr
                  key={`${entry.date}-${index}`}
                  className="border-b border-t-border-secondary last:border-0"
                >
                  <td className="px-4 py-3 text-body text-t-text-primary tabular-nums">
                    {entry.date}
                  </td>
                  <td className="px-4 py-3 text-body text-t-text-primary">
                    {entry.action}
                  </td>
                  <td className="px-4 py-3 text-body text-t-text-secondary">
                    {entry.author}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ConfirmModal
          open={!!confirmAction}
          onClose={() => setConfirmAction(null)}
          title={confirmAction?.label ?? ""}
          description={t("categoryDetail.statusChangeNote")}
          onConfirm={() =>
            confirmAction && handleStatusChange(confirmAction.status)
          }
          confirmDisabled={statusChanging}
          variant={confirmAction?.status === "archived" ? "danger" : "default"}
        />
      </div>
    </AppLayout>
  );
}
