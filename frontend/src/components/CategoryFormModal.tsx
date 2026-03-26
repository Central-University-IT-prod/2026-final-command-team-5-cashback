import { useForm } from "react-hook-form";
import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronDown, Info, TriangleAlert, X } from "lucide-react";
import { categoryIconOptions } from "@/lib/categoryIcons";
import { CategoryIcon } from "@/components/CategoryIcon";
import type { AdminCashbackVm } from "@/hooks/use-admin-queries";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";

const buildFormSchema = (
  periodOptions: string[],
  t: (key: string) => string,
) => {
  const periodEnum =
    periodOptions.length > 0
      ? z.enum(periodOptions as [string, ...string[]])
      : z.string().regex(/^\d{4}-\d{2}$/);

  return z
    .object({
      name: z
        .string()
        .min(1, t("categoryForm.validationRequired"))
        .max(80, t("categoryForm.validationMax80")),
      engName: z.string().max(80, t("categoryForm.validationMax80")).optional(),
      iconKey: z.string().min(1, t("categoryForm.validationSelectIcon")),
      cashbackPercentDefault: z.coerce
        .number()
        .min(0, t("categoryForm.validationMin0"))
        .max(100, t("categoryForm.validationMax100")),
      cashbackPercentSource: z.enum(["manual", "predicted"]),
      budgetLimit: z.coerce
        .number()
        .positive(t("categoryForm.validationBudgetPositive")),
      hardCap: z.boolean(),
      status: z.enum(["draft", "active", "paused", "archived"]),
      period: periodEnum,
    })
;
};

type FormValues = z.infer<ReturnType<typeof buildFormSchema>>;

interface Props {
  category: AdminCashbackVm | null;
  onSave: (data: {
    name: string;
    engName?: string;
    iconUrl?: string;
    cashbackPercentDefault: number;
    period: string;
    budgetLimit: number;
    hardCap: boolean;
    status: "draft" | "active" | "paused" | "archived";
  }) => Promise<void> | void;
  periodOptions: string[];
  defaultPeriod: string;
  onClose: () => void;
}

function buildIconUrl(iconKey: string) {
  const map: Record<string, string> = {
    "\u{1F37D}\uFE0F": "restaurants",
    "\u{1F6D2}": "grocery",
    "\u{1F695}": "taxi",
    "\u{1F48A}": "pharmacy",
    "\u{1F4E6}": "marketplace",
    "\u2708\uFE0F": "travel",
    "\u{1F484}": "beauty",
    "\u{1F3E0}": "home",
  };

  const slug = map[iconKey] ?? "generic";
  return `https://static.cashback.local/icons/${slug}.svg`;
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

export function CategoryFormModal({
  category,
  onSave,
  onClose,
  periodOptions,
  defaultPeriod,
}: Props) {
  const { t } = useTranslation();
  const schema = useMemo(
    () => buildFormSchema(periodOptions, t),
    [periodOptions, t],
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      engName: category?.engName ?? "",
      iconKey: category?.iconKey ?? "\u{1F4CB}",
      cashbackPercentDefault: category?.defaultRate ?? 3,
      cashbackPercentSource: "manual",
      budgetLimit: category?.budget ?? 100_000,
      hardCap: category?.hardCap ?? true,
      status: category?.status ?? "draft",
      period:
        (category?.periodMonth as FormValues["period"]) ??
        (defaultPeriod as FormValues["period"]),
    },
  });

  const iconKey = watch("iconKey");
  const budgetLimit = watch("budgetLimit");

  useEffect(() => {
    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflowY: body.style.overflowY,
    };

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflowY = "hidden";

    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflowY = previous.overflowY;
      window.scrollTo(0, scrollY);
    };
  }, []);

  const submit = handleSubmit(async (values) => {
    await onSave({
      name: values.name.trim(),
      engName: values.engName?.trim() || undefined,
      iconUrl: buildIconUrl(values.iconKey),
      cashbackPercentDefault: values.cashbackPercentDefault,
      period: values.period,
      budgetLimit: values.budgetLimit,
      hardCap: values.hardCap,
      status: values.status,
    });
  });

  return (
    <TooltipProvider delayDuration={100}>
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain">
        <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
        <div className="relative bg-card rounded-3xl p-6 max-w-[560px] w-full mx-4 my-8 max-h-[90vh] overflow-y-auto overscroll-contain">
          <button onClick={onClose} className="absolute top-4 right-4">
            <X size={20} className="text-t-text-secondary" />
          </button>
          <h2 className="text-section-title text-t-text-primary mb-6">
            {category
              ? t("categoryForm.editTitle")
              : t("categoryForm.newTitle")}
          </h2>

          <form onSubmit={submit}>
            <section className="mb-6">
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
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-caption text-t-text-secondary">
                      {t("categoryForm.iconLabel")}
                    </p>
                    <InfoTooltip text="Используется на карточке оффера и в аналитике." />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {categoryIconOptions.map((option) => (
                      <button
                        type="button"
                        key={option}
                        onClick={() =>
                          setValue("iconKey", option, { shouldValidate: true })
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                          iconKey === option
                            ? "bg-t-yellow text-t-yellow-text"
                            : "bg-t-bg-secondary text-t-text-secondary hover:bg-t-bg-tertiary"
                        }`}
                      >
                        <CategoryIcon
                          iconKey={option}
                          size={16}
                          strokeWidth={1.9}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-6">
              <h3 className="text-caption text-t-text-primary font-semibold mb-3 uppercase tracking-wider">
                {t("categoryForm.sectionEconomics")}
              </h3>
              <div className="mb-3">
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <div className={category ? "" : "hidden"}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-caption text-t-text-secondary">
                      {t("categoryForm.sourceManual")} /{" "}
                      {t("categoryForm.sourcePredicted")}
                    </label>
                    <InfoTooltip text="Вручную заданная ставка или предложенная ML-моделью." />
                  </div>

                  <div className="relative">
                    <select
                      {...register("cashbackPercentSource")}
                      className="w-full h-12 px-4 pr-10 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary focus:border-t-yellow focus:outline-none appearance-none"
                    >
                      <option value="manual">
                        {t("categoryForm.sourceManual")}
                      </option>
                      <option value="predicted">
                        {t("categoryForm.sourcePredicted")}
                      </option>
                    </select>

                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-t-text-primary" />
                  </div>
                </div>
                <div className={category ? "" : "md:col-span-2"}>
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
            </section>

            <section className={category ? "mb-6" : "hidden"}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-caption text-t-text-primary font-semibold uppercase tracking-wider">
                  {t("categoryForm.sectionPeriod")}
                </h3>
                <InfoTooltip text="Период в формате YYYY-MM, в котором действует оффер и его бюджет." />
              </div>

              {/* Обертка для кастомной стрелки  */}
              <div className="relative">
                <select
                  {...register("period")}
                  className="w-full h-12 px-4 pr-10 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary focus:border-t-yellow focus:outline-none appearance-none"
                >
                  {periodOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>

                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-t-text-primary" />
              </div>

              {errors.period && (
                <p className="text-caption text-t-danger mt-1">
                  {errors.period.message}
                </p>
              )}
            </section>

            <section className="mb-6">
              <h3 className="text-caption text-t-text-primary font-semibold mb-3 uppercase tracking-wider">
                {t("categoryForm.sectionSettings")}
              </h3>
              <div
                className={`grid grid-cols-1 gap-3 ${category ? "md:grid-cols-2" : ""}`}
              >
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
                <div className={category ? "" : "hidden"}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-caption text-t-text-secondary">
                      {t("categoryForm.hardCap")}
                    </label>
                    <InfoTooltip text="Останавливает выдачу кешбэка, когда бюджет закончится." />
                  </div>
                  <label className="flex items-center justify-between h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary">
                    <span>{t("categoryForm.hardCap")}</span>
                    <input
                      type="checkbox"
                      {...register("hardCap")}
                      className="h-4 w-4 rounded ml-2"
                    />
                  </label>
                </div>
              </div>
            </section>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="text-body text-t-blue hover:underline"
              >
                {t("categoryForm.cancel")}
              </button>
              <div className="flex-1" />
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-12 px-6 bg-t-yellow text-t-yellow-text rounded-xl text-body font-medium hover:bg-t-yellow-hover transition-colors disabled:opacity-40"
              >
                {t("categoryForm.save")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </TooltipProvider>
  );
}
