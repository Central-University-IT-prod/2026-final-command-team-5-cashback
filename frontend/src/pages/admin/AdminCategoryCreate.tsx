import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronDown, Info, Loader2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AppLayout } from "@/components/AppLayout";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ClientCashbackOfferCard } from "@/components/client/ClientCashbackOfferCard";
import { categoryIconOptions } from "@/lib/categoryIcons";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { formatMoney } from "@/lib/format";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { getAdminNav } from "./AdminDashboard";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ADMIN_DEFAULT_PERIOD,
  useCreateCashbackMutation,
  useChangeCashbackStatusMutation,
} from "@/hooks/use-admin-queries";

/* ─── Schema ─── */

function buildFormSchema(t: (key: string) => string) {
  return z.object({
    name: z
      .string()
      .min(1, t("categoryForm.validationRequired"))
      .max(80, t("categoryForm.validationMax80")),
    engName: z.string().max(80, t("categoryForm.validationMax80")).optional(),
    subtitle: z.string().max(140, t("categoryForm.validationMax140")).optional(),
    iconKey: z.string().min(1, t("categoryForm.validationSelectIcon")),
    cashbackPercentDefault: z.coerce
      .number()
      .min(0, t("categoryForm.validationMin0"))
      .max(100, t("categoryForm.validationMax100")),
    budgetLimit: z.coerce
      .number()
      .positive(t("categoryForm.validationBudgetPositive")),
    hardCap: z.boolean(),
    status: z.enum(["draft", "active", "paused", "archived"]),
    period: z.string().regex(/^\d{4}-\d{2}$/),
  });
}

type FormValues = z.infer<ReturnType<typeof buildFormSchema>>;
type PreviewBudgetState = "available" | "low" | "exhausted";

/* ─── Helpers ─── */

function buildIconUrl(iconKey: string) {
  return `https://static.cashback.local/icons/emoji-${encodeURIComponent(iconKey)}.svg`;
}

function InfoTooltip({
  text,
  side = "top",
}: {
  text: string;
  side?: "top" | "right" | "bottom" | "left";
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-t-bg-tertiary text-t-text-secondary hover:bg-t-bg-secondary cursor-default">
          <Info size={14} />
        </span>
      </TooltipTrigger>
      <TooltipContent side={side}>{text}</TooltipContent>
    </Tooltip>
  );
}

function getPreviewBudgetState(budget: number): PreviewBudgetState {
  if (budget > 0 && budget < 10000) {
    return "low";
  }

  return "available";
}

function getPreviewOfferIndicatorClass(status: string) {
  const statusConfig: Record<string, string> = {
    active: "bg-m-success",
    paused: "bg-m-warning",
    draft: "bg-m-border-subtle",
    archived: "bg-m-border-subtle",
  };

  return statusConfig[status] ?? "bg-m-border-subtle";
}

function AdminClientPreviewPanel({
  title,
  subtitle,
  iconKey,
  rate,
  budget,
  period,
  status,
}: {
  title: string;
  subtitle?: string;
  iconKey: string;
  rate: number;
  budget: number;
  period: string;
  status: string;
}) {
  const { t } = useTranslation();

  return (
    <div className="overflow-hidden rounded-[28px] border border-t-border-primary bg-card shadow-[0_18px_60px_rgba(15,23,42,0.08)]">
      <div className="border-b border-t-border-primary bg-card px-5 py-5">
        <p className="text-caption font-semibold uppercase tracking-[0.24em] text-t-text-secondary">
          {t("categoryCreate.previewTitle")}
        </p>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-body font-semibold text-t-text-primary">
              {t("categoryCreate.previewClientTitle")}
            </h2>
            <p className="mt-1 max-w-[28ch] text-caption leading-6 text-t-text-secondary">
              {t("categoryCreate.previewDescription")}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <div className="rounded-[24px] border border-m-border-subtle bg-m-bg p-4">
          <ClientCashbackOfferCard
            title={title}
            subtitle={subtitle}
            predictedCashbackPercent={rate}
            budgetState={getPreviewBudgetState(budget)}
            indicatorClassName={getPreviewOfferIndicatorClass(status)}
            palette={{
              bg: "bg-orange-100 dark:bg-orange-900/30",
              text: "text-orange-500",
            }}
            iconKey={iconKey}
            iconName={title}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-t-bg-secondary px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-t-text-tertiary">
              {t("categoryCreate.previewMetaBudget")}
            </p>
            <p className="mt-2 text-body font-semibold text-t-text-primary">
              {formatMoney(budget)}
            </p>
          </div>
          <div className="rounded-2xl bg-t-bg-secondary px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-t-text-tertiary">
              {t("categoryCreate.previewMetaPeriod")}
            </p>
            <p className="mt-2 text-body font-semibold text-t-text-primary">
              {period}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Page ─── */

export default function AdminCategoryCreate() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const adminNav = getAdminNav(t);

  const createMutation = useCreateCashbackMutation(ADMIN_DEFAULT_PERIOD);
  const statusMutation = useChangeCashbackStatusMutation(ADMIN_DEFAULT_PERIOD);

  const schema = buildFormSchema(t);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      engName: "",
      iconKey: "\u{1F4CB}",
      cashbackPercentDefault: 3,
      budgetLimit: 100_000,
      hardCap: true,
      status: "draft",
      period: ADMIN_DEFAULT_PERIOD as FormValues["period"],
    },
  });

  const watchName = watch("name");
  const watchEngName = watch("engName");
  const watchSubtitle = watch("subtitle");
  const watchIconKey = watch("iconKey");
  const watchRate = watch("cashbackPercentDefault");
  const watchBudget = watch("budgetLimit");
  const watchStatus = watch("status");
  const watchPeriod = watch("period");
  const iconKey = watch("iconKey");
  const budgetLimit = watch("budgetLimit");
  const previewTitle = getLocalizedCashbackName(
    {
      name: watchName.trim() || t("categoryCreate.previewFallbackName"),
      engName: watchEngName,
    },
    i18n.language,
  );
  const previewSubtitle = watchSubtitle?.trim() || undefined;

  const saving = isSubmitting || createMutation.isPending || statusMutation.isPending;

  const submit = handleSubmit(async (values) => {
    const subtitle = values.subtitle?.trim() || undefined;
    const created = await createMutation.mutateAsync({
      name: values.name.trim(),
      engName: values.engName?.trim() || undefined,
      ...(subtitle ? { subtitle } : {}),
      iconUrl: buildIconUrl(values.iconKey),
      cashbackPercentMin: 0,
      cashbackPercentMax: 100,
      cashbackPercentDefault: values.cashbackPercentDefault,
      period: values.period,
      budget: {
        period: values.period,
        budgetLimit: values.budgetLimit,
        hardCap: values.hardCap,
      },
    });

    if (values.status !== "draft") {
      await statusMutation.mutateAsync({
        cashbackId: created.cashbackId,
        status: values.status,
        reason: "Status set on cashback creation",
      });
    }

    navigate("/admin/categories");
  });

  return (
    <AppLayout navItems={adminNav}>
      <TooltipProvider delayDuration={100}>
        <div className="p-4 pt-14 md:p-6 md:pt-6">
          {/* Back */}
          <button
            onClick={() => navigate("/admin/categories")}
            className="flex items-center gap-2 text-body text-t-text-secondary hover:text-t-text-primary mb-4 transition-colors"
          >
            <ArrowLeft size={18} />
            {t("categoryCreate.back")}
          </button>

          <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-page-title text-t-text-primary">
                {t("categoryCreate.pageTitle")}
              </h1>
              <p className="mt-2 max-w-2xl text-body text-t-text-secondary">
                {t("categoryCreate.pageDescription")}
              </p>
            </div>
          </div>

          <div className="mb-6 lg:hidden">
            <Collapsible defaultOpen>
              <div className="overflow-hidden rounded-2xl border border-t-border-primary bg-card">
                <CollapsibleTrigger className="flex w-full items-center justify-between px-5 py-4 text-left">
                  <div>
                    <p className="text-caption font-semibold uppercase tracking-[0.18em] text-t-text-secondary">
                      {t("categoryCreate.previewTitle")}
                    </p>
                    <p className="mt-1 text-body font-medium text-t-text-primary">
                      {t("categoryCreate.previewClientTitle")}
                    </p>
                  </div>
                  <ChevronDown className="text-t-text-secondary" size={18} />
                </CollapsibleTrigger>
                <CollapsibleContent className="border-t border-t-border-primary px-4 pb-4 pt-4">
                  <AdminClientPreviewPanel
                    title={previewTitle}
                    subtitle={previewSubtitle}
                    iconKey={watchIconKey}
                    rate={watchRate}
                    budget={watchBudget}
                    period={watchPeriod}
                    status={watchStatus}
                  />
                </CollapsibleContent>
              </div>
            </Collapsible>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:h-[calc(100vh-12rem)] lg:grid-cols-[minmax(0,1fr),380px] lg:gap-8 lg:overflow-hidden">
            <div className="min-h-0 lg:overflow-y-auto lg:pr-2">
              {/* Left — Form */}
              <motion.form
                onSubmit={submit}
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="space-y-6 lg:pb-8"
              >
              {/* Basic */}
              <motion.section
                variants={staggerItem}
                className="bg-card border border-t-border-primary rounded-2xl p-5"
              >
                <h3 className="text-caption text-t-text-primary font-semibold mb-3 uppercase tracking-wider">
                  {t("categoryForm.sectionBasic")}
                </h3>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-caption text-t-text-secondary">
                        {t("categoryForm.nameRuLabel")}
                      </label>
                      <InfoTooltip text="Короткое имя оффера, видно в списке и карточке." />
                    </div>
                    <input
                      {...register("name")}
                      placeholder={t("categoryForm.nameRuPlaceholder")}
                      className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    />
                    {errors.name && (
                      <p className="text-caption text-t-danger mt-1">
                        {errors.name.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-caption text-t-text-secondary">
                        {t("categoryForm.nameEnLabel")}
                      </label>
                      <InfoTooltip text="Имя для английской версии интерфейса (необязательно)." />
                    </div>
                    <input
                      {...register("engName")}
                      placeholder={t("categoryForm.nameEnPlaceholder")}
                      className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    />
                   {errors.engName && (
                      <p className="text-caption text-t-danger mt-1">
                        {errors.engName.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-caption text-t-text-secondary">
                        {t("categoryForm.subtitlePlaceholder")}
                      </label>
                      <InfoTooltip text="Короткое описание для карточки категории (необязательно)." />
                    </div>
                    <input
                      {...register("subtitle")}
                      placeholder={t("categoryForm.subtitlePlaceholder")}
                      className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    />
                    {errors.subtitle && (
                      <p className="text-caption text-t-danger mt-1">
                        {errors.subtitle.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-caption text-t-text-secondary">
                        {t("categoryForm.iconLabel")}
                      </p>
                      <InfoTooltip text="Используется на карточке оффера и в аналитике." />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {categoryIconOptions.map((option) => (
                        <motion.button
                          type="button"
                          key={option}
                          onClick={() =>
                            setValue("iconKey", option, { shouldValidate: true })
                          }
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.9 }}
                          transition={{ type: "spring", stiffness: 400, damping: 20 }}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                            iconKey === option
                              ? "bg-t-yellow text-t-yellow-text shadow-[0_0_12px_hsl(var(--accent-yellow)/0.4)]"
                              : "bg-t-bg-secondary text-t-text-secondary hover:bg-t-bg-tertiary"
                          }`}
                        >
                          <CategoryIcon
                            iconKey={option}
                            size={16}
                            strokeWidth={1.9}
                          />
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.section>

              {/* Economics */}
              <motion.section
                variants={staggerItem}
                className="bg-card border border-t-border-primary rounded-2xl p-5"
              >
                <h3 className="text-caption text-t-text-primary font-semibold mb-3 uppercase tracking-wider">
                  {t("categoryForm.sectionEconomics")}
                </h3>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-caption text-t-text-secondary">
                        {t("categoryForm.defaultPercent")}
                      </label>
                      <InfoTooltip text="Ставка кешбэка для категории." />
                    </div>
                    <input
                      {...register("cashbackPercentDefault")}
                      placeholder={t("categoryForm.defaultPercent")}
                      type="number"
                      className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    />
                    {errors.cashbackPercentDefault && (
                      <p className="text-caption text-t-danger mt-1">
                        {errors.cashbackPercentDefault.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-caption text-t-text-secondary">
                        {t("categoryForm.budgetPlaceholder")}
                      </label>
                      <InfoTooltip text="Сколько денег готовы потратить на кешбэк в выбранном периоде." />
                    </div>
                    <input
                      {...register("budgetLimit")}
                      placeholder={t("categoryForm.budgetPlaceholder")}
                      type="number"
                      className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none"
                    />
                    {errors.budgetLimit && (
                      <p className="text-caption text-t-danger mt-1">
                        {errors.budgetLimit.message}
                      </p>
                    )}
                    {budgetLimit > 0 && budgetLimit < 10000 && (
                      <div className="mt-2 p-3 bg-t-yellow/10 border border-t-yellow rounded-xl">
                        <p className="flex items-center gap-2 text-caption text-t-text-primary">
                          <TriangleAlert size={16} strokeWidth={1.9} />
                          {t("categoryForm.budgetWarning")}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.section>

              {/* Settings */}
              <motion.section
                variants={staggerItem}
                className="bg-card border border-t-border-primary rounded-2xl p-5"
              >
                <h3 className="text-caption text-t-text-primary font-semibold mb-3 uppercase tracking-wider">
                  {t("categoryForm.sectionSettings")}
                </h3>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-caption text-t-text-secondary">
                      {t("categoryForm.statusDraft")} /{" "}
                      {t("categoryForm.statusActive")}
                    </label>
                    <InfoTooltip text="Начальный статус после сохранения. Можно сразу выбрать Active." />
                  </div>
                  <div className="relative">
                    <select
                      {...register("status")}
                      className="w-full h-12 px-4 pr-10 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary focus:border-t-yellow focus:outline-none appearance-none"
                    >
                      <option value="draft">
                        {t("categoryForm.statusDraft")}
                      </option>
                      <option value="active">
                        {t("categoryForm.statusActive")}
                      </option>
                      <option value="paused">
                        {t("categoryForm.statusPaused")}
                      </option>
                      <option value="archived">
                        {t("categoryForm.statusArchived")}
                      </option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-t-text-primary" />
                  </div>
                </div>
              </motion.section>

                {/* Actions */}
                <motion.div variants={staggerItem} className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => navigate("/admin/categories")}
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-t-border-primary bg-card px-5 text-body font-medium text-t-text-secondary transition-colors hover:bg-t-bg-secondary hover:text-t-text-primary"
                  >
                    {t("categoryForm.cancel")}
                  </button>
                  <div className="flex-1" />
                  <motion.button
                    type="submit"
                    disabled={saving}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    className="h-12 px-6 bg-t-yellow text-t-yellow-text rounded-xl text-body font-medium hover:bg-t-yellow-hover transition-colors disabled:opacity-40 flex items-center gap-2"
                  >
                    {saving && <Loader2 size={16} className="animate-spin" />}
                    {saving
                      ? t("categoryCreate.creating")
                      : t("categoryCreate.create")}
                  </motion.button>
                </motion.div>
              </motion.form>
            </div>

            {/* Right — Fixed Preview Rail */}
            <div className="hidden lg:flex lg:min-h-0 lg:flex-col">
              <div className="flex h-full flex-col rounded-[32px] border border-t-border-primary bg-t-bg-secondary/35 p-4">
                <AdminClientPreviewPanel
                  title={previewTitle}
                  subtitle={previewSubtitle}
                  iconKey={watchIconKey}
                  rate={watchRate}
                  budget={watchBudget}
                  period={watchPeriod}
                  status={watchStatus}
                />
                <div className="mt-4 rounded-2xl border border-dashed border-t-border-primary bg-card/70 px-5 py-4">
                  <p className="text-caption leading-6 text-t-text-secondary">
                    {t("categoryCreate.previewAside")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </TooltipProvider>
    </AppLayout>
  );
}
