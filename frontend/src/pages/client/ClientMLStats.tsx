import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpDown, ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  CategoryFeatureImportance,
  FeatureContribution,
  PersonalizedCashbacksResponse,
  RecommendedCashbackItem,
  ScoredCategoryItem,
} from "@/api/types";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ClientPageShell } from "@/components/layout/ClientPageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { getLocalizedMlFeatureName } from "@/lib/mlFeatureLocalization";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type RankedCandidate = ScoredCategoryItem & {
  rank: number;
  isRecommended: boolean;
  predictedCashbackPercent?: number;
  importance?: CategoryFeatureImportance;
};

type ChartContribution = {
  feature: string;
  contribution: number;
};

const DEFAULT_VISIBLE_RANKS = 8;
const MAX_FEATURES_PER_SIDE = 3;
const categoryTranslations: Record<string, { ru: string; en: string }> = {
  "образование": { ru: "Образование", en: "Education" },
  "education": { ru: "Образование", en: "Education" },
  "рестораны": { ru: "Рестораны", en: "Restaurants" },
  "restaurants": { ru: "Рестораны", en: "Restaurants" },
  "аптеки": { ru: "Аптеки", en: "Pharmacy" },
  "pharmacy": { ru: "Аптеки", en: "Pharmacy" },
  "развлечения": { ru: "Развлечения", en: "Entertainment" },
  "entertainment": { ru: "Развлечения", en: "Entertainment" },
  "ж/д билеты": { ru: "Ж/д билеты", en: "Railway tickets" },
  "railway tickets": { ru: "Ж/д билеты", en: "Railway tickets" },
  "книги и канцтовары": { ru: "Книги и канцтовары", en: "Books and stationery" },
  "books and stationery": { ru: "Книги и канцтовары", en: "Books and stationery" },
  "ремонт и мебель": { ru: "Ремонт и мебель", en: "Home and furniture" },
  "home and furniture": { ru: "Ремонт и мебель", en: "Home and furniture" },
  "красота": { ru: "Красота", en: "Beauty" },
  "beauty": { ru: "Красота", en: "Beauty" },
  "такси": { ru: "Такси", en: "Taxi" },
  "taxi": { ru: "Такси", en: "Taxi" },
  "одежда и обувь": { ru: "Одежда и обувь", en: "Clothing and shoes" },
  "clothing and shoes": { ru: "Одежда и обувь", en: "Clothing and shoes" },
  "цветы": { ru: "Цветы", en: "Flowers" },
  "flowers": { ru: "Цветы", en: "Flowers" },
  "искусство": { ru: "Искусство", en: "Art" },
  "art": { ru: "Искусство", en: "Art" },
  "спорттовары": { ru: "Спорттовары", en: "Sports goods" },
  "sports goods": { ru: "Спорттовары", en: "Sports goods" },
  "музыка": { ru: "Музыка", en: "Music" },
  "music": { ru: "Музыка", en: "Music" },
  "каршеринг": { ru: "Каршеринг", en: "Car sharing" },
  "car sharing": { ru: "Каршеринг", en: "Car sharing" },
  "супермаркеты": { ru: "Супермаркеты", en: "Supermarkets" },
  "supermarkets": { ru: "Супермаркеты", en: "Supermarkets" },
  "подарки и творчество": { ru: "Подарки и творчество", en: "Gifts and crafts" },
  "gifts and crafts": { ru: "Подарки и творчество", en: "Gifts and crafts" },
  "автоуслуги": { ru: "Автоуслуги", en: "Auto services" },
  "auto services": { ru: "Автоуслуги", en: "Auto services" },
  "животные": { ru: "Животные", en: "Pets" },
  "pets": { ru: "Животные", en: "Pets" },
  "фастфуд": { ru: "Фастфуд", en: "Fast food" },
  "fast food": { ru: "Фастфуд", en: "Fast food" },
  "заправки": { ru: "Заправки", en: "Gas stations" },
  "gas stations": { ru: "Заправки", en: "Gas stations" },
};

function formatScore(score: number): string {
  return score.toFixed(3);
}

function formatContribution(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(3)}`;
}

function truncateFeatureLabel(value: string, maxLength = 18): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1)}…`;
}

function getScoreBarWidth(score: number, maxScore: number): string {
  if (maxScore <= 0) {
    return "0%";
  }

  return `${Math.max((score / maxScore) * 100, 6)}%`;
}

function getTopFeatureGroups(
  contributions: FeatureContribution[],
): {
  positive: FeatureContribution[];
  negative: FeatureContribution[];
  chartData: ChartContribution[];
} {
  const positive = contributions
    .filter((feature) => feature.contribution > 0)
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, MAX_FEATURES_PER_SIDE);

  const negative = contributions
    .filter((feature) => feature.contribution < 0)
    .sort((a, b) => a.contribution - b.contribution)
    .slice(0, MAX_FEATURES_PER_SIDE);

  return {
    positive,
    negative,
    chartData: [...positive, ...negative].map((feature) => ({
      feature: feature.feature,
      contribution: feature.contribution,
    })),
  };
}

function getInitialCategory(
  items: RecommendedCashbackItem[],
  candidates: RankedCandidate[],
): string {
  return items[0]?.name ?? candidates[0]?.category ?? "";
}

function localizeCategoryName(
  category: string,
  lang: string,
  recommendedItem?: RecommendedCashbackItem,
): string {
  if (recommendedItem) {
    return getLocalizedCashbackName(
      { name: recommendedItem.name, engName: recommendedItem.engName },
      lang,
    );
  }

  const translation = categoryTranslations[category.trim().toLowerCase()];
  if (translation) {
    return lang === "en" ? translation.en : translation.ru;
  }

  return category;
}

export function ClientMLStats() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const offer = location.state?.offer as PersonalizedCashbacksResponse | undefined;
  const hasMlStats = Boolean(
    offer?.allCandidates && offer?.perCategoryFeatureImportance,
  );
  const recommendedByCategory = new Map(
    (offer?.items ?? []).map((item) => [item.name, item]),
  );
  const importanceByCategory = new Map(
    (offer?.perCategoryFeatureImportance ?? []).map((item) => [item.category, item]),
  );
  const rankedCandidates: RankedCandidate[] = [...(offer?.allCandidates ?? [])]
    .sort((a, b) => b.score - a.score)
    .map((candidate, index) => ({
      ...candidate,
      rank: index + 1,
      isRecommended: recommendedByCategory.has(candidate.category),
      predictedCashbackPercent: recommendedByCategory.get(candidate.category)?.predictedCashbackPercent,
      importance: importanceByCategory.get(candidate.category),
    }));

  const [showAll, setShowAll] = useState(false);
  const [activeCategory, setActiveCategory] = useState(
    getInitialCategory(offer.items, rankedCandidates),
  );

  useEffect(() => {
    if (!rankedCandidates.some((candidate) => candidate.category === activeCategory)) {
      setActiveCategory(getInitialCategory(offer?.items ?? [], rankedCandidates));
    }
  }, [activeCategory, offer?.items, rankedCandidates]);

  if (!hasMlStats || !offer) {
    return <Navigate to="/client/select" replace />;
  }

  const visibleCandidates = showAll
    ? rankedCandidates
    : rankedCandidates.slice(0, DEFAULT_VISIBLE_RANKS);
  const topPicks = offer.items
    .map((item) => rankedCandidates.find((candidate) => candidate.category === item.name))
    .filter((item): item is RankedCandidate => Boolean(item));
  const activeCandidate = rankedCandidates.find((candidate) => candidate.category === activeCategory)
    ?? rankedCandidates[0];
  const activeContributions = getTopFeatureGroups(
    activeCandidate?.importance?.featureContributions ?? [],
  );
  const maxScore = rankedCandidates[0]?.score ?? 0;
  const maxContribution = Math.max(
    ...activeContributions.chartData.map((item) => Math.abs(item.contribution)),
    0.1,
  );
  const localizeFeatureName = (feature: string) =>
    getLocalizedMlFeatureName(feature, i18n.language);

  return (
    <ClientPageShell>
      <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-4 md:px-6 lg:px-10">
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            aria-label={t("clientSelect.mlStatsBack")}
            className="mt-1 rounded-full text-m-text hover:bg-m-surface hover:text-m-text"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold leading-tight text-m-text md:text-[34px]">
              {t("clientSelect.mlStatsTitle")}
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-6 text-m-text-secondary md:text-[15px]">
              {t("clientSelect.mlStatsSubtitle")}
            </p>
          </div>
        </div>

        <Card className="mt-6 overflow-hidden rounded-[28px] border-m-border-subtle bg-m-surface shadow-none">
          <CardContent className="p-0">
            <div className="border-b border-m-border-subtle bg-[linear-gradient(135deg,rgba(255,255,255,0.08),transparent_55%)] px-5 py-5 md:px-7">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-m-text-tertiary">
                    {t("clientSelect.mlStatsHeroEyebrow")}
                  </p>
                  <h2 className="mt-2 text-[24px] font-semibold text-m-text md:text-[28px]">
                    {t("clientSelect.mlStatsTopPicksTitle")}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge className="rounded-full border border-m-border bg-m-bg px-3 py-1 text-[12px] font-medium text-m-text">
                    {t("clientSelect.mlStatsPeriodBadge", { period: offer.period })}
                  </Badge>
                  <Badge className="rounded-full border border-m-border bg-m-bg px-3 py-1 text-[12px] font-medium text-m-text">
                    {t("clientSelect.mlStatsAnalyzedBadge", { count: rankedCandidates.length })}
                  </Badge>
                  <Badge className="rounded-full border border-m-border bg-m-bg px-3 py-1 text-[12px] font-medium text-m-text">
                    {t("clientSelect.mlStatsRecommendedBadge", { count: offer.topK })}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid gap-3 px-4 py-4 md:grid-cols-5 md:px-5">
              {topPicks.map((candidate) => (
                <button
                  key={candidate.category}
                  type="button"
                  onClick={() => setActiveCategory(candidate.category)}
                  className={`rounded-[24px] border p-4 text-left transition-colors ${
                    activeCategory === candidate.category
                      ? "border-m-accent bg-m-accent-subtle"
                      : "border-m-border-subtle bg-m-bg hover:border-m-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-m-surface text-m-accent-strong">
                      <CategoryIcon name={candidate.category} className="text-current" size={20} />
                    </div>
                    <Badge className="rounded-full border-0 bg-m-accent px-2.5 py-1 text-[11px] font-semibold text-m-accent-text">
                      #{candidate.rank}
                    </Badge>
                  </div>
                  <p className="mt-4 line-clamp-2 text-[15px] font-semibold leading-5 text-m-text">
                    {localizeCategoryName(
                      candidate.category,
                      i18n.language,
                      recommendedByCategory.get(candidate.category),
                    )}
                  </p>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[12px] text-m-text-secondary">
                        {t("clientSelect.mlStatsPredictedRate")}
                      </p>
                      <p className="text-[22px] font-semibold leading-none text-m-text">
                        {candidate.predictedCashbackPercent ?? 0}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[12px] text-m-text-secondary">
                        {t("clientSelect.mlStatsScoreLabel")}
                      </p>
                      <p className="text-[14px] font-semibold text-m-text">
                        {formatScore(candidate.score)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <Card className="rounded-[28px] border-m-border-subtle bg-m-surface shadow-none">
            <CardContent className="p-5 md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-m-text-tertiary">
                    {t("clientSelect.mlStatsRankingEyebrow")}
                  </p>
                  <h2 className="mt-2 text-[20px] font-semibold text-m-text">
                    {t("clientSelect.mlStatsRankingTitle")}
                  </h2>
                  <p className="mt-2 text-[14px] leading-6 text-m-text-secondary">
                    {t("clientSelect.mlStatsRankingSubtitle")}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAll((current) => !current)}
                  className="shrink-0 rounded-full border border-m-border bg-m-bg px-3 text-m-text hover:bg-m-surface"
                >
                  <ArrowUpDown className="h-4 w-4" />
                  {showAll
                    ? t("clientSelect.mlStatsShowLess")
                    : t("clientSelect.mlStatsShowAll")}
                </Button>
              </div>

              <div className="mt-5 space-y-2">
                {visibleCandidates.map((candidate) => {
                  const stateLabel = candidate.rank <= offer.topK
                    ? t("clientSelect.mlStatsTopFive")
                    : candidate.rank <= DEFAULT_VISIBLE_RANKS
                      ? t("clientSelect.mlStatsNearCutoff")
                      : null;

                  return (
                    <button
                      key={candidate.category}
                      type="button"
                      onClick={() => setActiveCategory(candidate.category)}
                      className={`flex w-full items-center gap-3 rounded-[22px] border px-4 py-3 text-left transition-colors ${
                        activeCategory === candidate.category
                          ? "border-m-accent bg-m-accent-subtle"
                          : "border-m-border-subtle bg-m-bg hover:border-m-border"
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-m-surface text-[13px] font-semibold text-m-text">
                        {candidate.rank}
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-m-surface text-m-accent-strong">
                        <CategoryIcon name={candidate.category} className="text-current" size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[14px] font-medium text-m-text md:text-[15px]">
                            {localizeCategoryName(
                              candidate.category,
                              i18n.language,
                              recommendedByCategory.get(candidate.category),
                            )}
                          </p>
                          {stateLabel ? (
                            <Badge className="rounded-full border-0 bg-m-bg px-2 py-0.5 text-[10px] font-medium text-m-text-secondary">
                              {stateLabel}
                            </Badge>
                          ) : null}
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-m-border-subtle">
                          <div
                            className={`h-full rounded-full ${
                              candidate.rank <= offer.topK ? "bg-m-accent" : "bg-m-text-tertiary"
                            }`}
                            style={{ width: getScoreBarWidth(candidate.score, maxScore) }}
                          />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[12px] text-m-text-secondary">
                          {t("clientSelect.mlStatsScoreLabel")}
                        </p>
                        <p className="text-[14px] font-semibold text-m-text">
                          {formatScore(candidate.score)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[28px] border-m-border-subtle bg-m-surface shadow-none">
            <CardContent className="p-5 md:p-6">
              <div className="flex flex-col gap-4">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-m-text-tertiary">
                    {t("clientSelect.mlStatsWhyEyebrow")}
                  </p>
                  <h2 className="mt-2 text-[20px] font-semibold text-m-text">
                    {t("clientSelect.mlStatsWhyTitle")}
                  </h2>
                  <p className="mt-2 text-[14px] leading-6 text-m-text-secondary">
                    {t("clientSelect.mlStatsWhySubtitle")}
                  </p>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {topPicks.map((candidate) => (
                    <button
                      key={candidate.category}
                      type="button"
                      onClick={() => setActiveCategory(candidate.category)}
                      className={`shrink-0 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors ${
                        activeCategory === candidate.category
                          ? "border-m-accent bg-m-accent text-m-accent-text"
                          : "border-m-border-subtle bg-m-bg text-m-text"
                      }`}
                    >
                      {localizeCategoryName(
                        candidate.category,
                        i18n.language,
                        recommendedByCategory.get(candidate.category),
                      )}
                    </button>
                  ))}
                </div>

                <Select value={activeCategory} onValueChange={setActiveCategory}>
                  <SelectTrigger className="h-12 rounded-2xl border-m-border-subtle bg-m-bg text-left text-m-text">
                    <SelectValue placeholder={t("clientSelect.mlStatsMoreCategories")} />
                  </SelectTrigger>
                  <SelectContent>
                    {rankedCandidates.map((candidate) => (
                      <SelectItem key={candidate.category} value={candidate.category}>
                        {candidate.rank}. {localizeCategoryName(
                          candidate.category,
                          i18n.language,
                          recommendedByCategory.get(candidate.category),
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {activeCandidate ? (
                  <div className="rounded-[24px] border border-m-border-subtle bg-m-bg p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-m-surface text-m-accent-strong">
                          <CategoryIcon name={activeCandidate.category} className="text-current" size={20} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-m-text-tertiary">
                            {t("clientSelect.mlStatsActiveCategory")}
                          </p>
                          <h3 className="mt-1 text-[18px] font-semibold text-m-text">
                            {localizeCategoryName(
                              activeCandidate.category,
                              i18n.language,
                              recommendedByCategory.get(activeCandidate.category),
                            )}
                          </h3>
                        </div>
                      </div>
                      <Badge className="rounded-full border-0 bg-m-accent px-3 py-1 text-[12px] font-semibold text-m-accent-text">
                        #{activeCandidate.rank}
                      </Badge>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-[20px] bg-m-surface p-4">
                        <p className="text-[12px] text-m-text-secondary">
                          {t("clientSelect.mlStatsScoreLabel")}
                        </p>
                        <p className="mt-1 text-[24px] font-semibold leading-none text-m-text">
                          {formatScore(activeCandidate.score)}
                        </p>
                      </div>
                      <div className="rounded-[20px] bg-m-surface p-4">
                        <p className="text-[12px] text-m-text-secondary">
                          {t("clientSelect.mlStatsPredictedRate")}
                        </p>
                        <p className="mt-1 text-[24px] font-semibold leading-none text-m-text">
                          {activeCandidate.predictedCashbackPercent ?? 0}%
                        </p>
                      </div>
                    </div>

                    {activeContributions.chartData.length > 0 ? (
                      <>
                        <div className="mt-5 rounded-[20px] border border-m-border-subtle bg-m-surface px-4 py-3">
                          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-m-text-tertiary">
                            {t("clientSelect.mlStatsChartLogicTitle")}
                          </p>
                          <p className="mt-2 text-[13px] leading-6 text-m-text-secondary">
                            {t("clientSelect.mlStatsChartLogicBody", {
                              positiveCount: MAX_FEATURES_PER_SIDE,
                              negativeCount: MAX_FEATURES_PER_SIDE,
                            })}
                          </p>
                        </div>

                        <div className="mt-5 h-[280px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={activeContributions.chartData}
                              layout="vertical"
                              margin={{ top: 8, right: 12, left: 12, bottom: 8 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148,163,184,0.14)" />
                              <XAxis
                                type="number"
                                domain={[-maxContribution, maxContribution]}
                                tickLine={false}
                                axisLine={false}
                                tick={{ fontSize: 12, fill: "currentColor" }}
                                tickFormatter={(value) => value.toFixed(2)}
                              />
                              <YAxis
                                dataKey="feature"
                                type="category"
                                width={118}
                                tickLine={false}
                                axisLine={false}
                                tick={{ fontSize: 12, fill: "currentColor" }}
                                tickFormatter={(value: string) =>
                                  truncateFeatureLabel(localizeFeatureName(value))
                                }
                              />
                              <Tooltip
                                cursor={{ fill: "rgba(148,163,184,0.08)" }}
                                content={({ active, payload, label }) => {
                                  if (!active || !payload?.length || typeof label !== "string") {
                                    return null;
                                  }

                                  const contribution = Number(payload[0]?.value ?? 0);

                                  return (
                                    <div className="rounded-[16px] border border-m-border-subtle bg-m-surface px-3 py-2 shadow-lg">
                                      <p className="max-w-[240px] text-[12px] font-medium leading-5 text-m-text">
                                        {localizeFeatureName(label)}
                                      </p>
                                      <p
                                        className={`mt-1 text-[12px] font-semibold ${
                                          contribution > 0 ? "text-m-success" : "text-m-danger"
                                        }`}
                                      >
                                        {t("clientSelect.mlStatsContributionValue")}:{" "}
                                        {formatContribution(contribution)}
                                      </p>
                                    </div>
                                  );
                                }}
                              />
                              <ReferenceLine x={0} stroke="rgba(148,163,184,0.4)" />
                              <Bar dataKey="contribution" radius={999} barSize={18}>
                                {activeContributions.chartData.map((entry) => (
                                  <Cell
                                    key={entry.feature}
                                    fill={entry.contribution > 0 ? "rgb(22 163 74)" : "rgb(220 38 38)"}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-[20px] border border-m-border-subtle bg-m-surface p-4">
                            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-m-text-tertiary">
                              {t("clientSelect.mlStatsPositiveTitle")}
                            </p>
                            <div className="mt-3 space-y-2">
                              {activeContributions.positive.map((feature) => (
                                <div
                                  key={feature.feature}
                                  className="group flex items-center justify-between gap-3 text-[13px]"
                                >
                                  <span
                                    className="min-w-0 truncate text-m-text group-hover:whitespace-normal group-hover:break-words"
                                  >
                                    {localizeFeatureName(feature.feature)}
                                  </span>
                                  <span className="shrink-0 font-semibold text-m-success">
                                    {formatContribution(feature.contribution)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-[20px] border border-m-border-subtle bg-m-surface p-4">
                            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-m-text-tertiary">
                              {t("clientSelect.mlStatsNegativeTitle")}
                            </p>
                            <div className="mt-3 space-y-2">
                              {activeContributions.negative.map((feature) => (
                                <div
                                  key={feature.feature}
                                  className="group flex items-center justify-between gap-3 text-[13px]"
                                >
                                  <span
                                    className="min-w-0 truncate text-m-text group-hover:whitespace-normal group-hover:break-words"
                                  >
                                    {localizeFeatureName(feature.feature)}
                                  </span>
                                  <span className="shrink-0 font-semibold text-m-danger">
                                    {formatContribution(feature.contribution)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="mt-5 rounded-[20px] border border-dashed border-m-border bg-m-surface px-4 py-8 text-center">
                        <p className="text-[14px] font-medium text-m-text">
                          {t("clientSelect.mlStatsNoContributionTitle")}
                        </p>
                        <p className="mt-2 text-[13px] leading-6 text-m-text-secondary">
                          {t("clientSelect.mlStatsNoContributionBody")}
                        </p>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ClientPageShell>
  );
}
