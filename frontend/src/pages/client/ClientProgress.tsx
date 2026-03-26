import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ChevronLeft, WifiOff, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { getCashbacks, getProgress, getSelectedCashbacks } from '@/api/clientApi';
import { formatMoneyPrefix } from '@/lib/format';
import { getLocalizedCashbackName } from '@/lib/cashbackLocalization';
import type { ProgressResponse } from '@/api/types';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ClientPageShell } from '@/components/layout/ClientPageShell';
import { ClientStateBanner, ClientStateCard } from '@/components/ClientStateMessage';
import { isApiError } from '@/utils/apiError';
import { useCountUp } from '@/hooks/useCountUp';
import { useAnimatedProgress } from '@/hooks/useAnimatedProgress';
import { staggerContainer, staggerItem, ease } from '@/lib/motion';
import { useWebHaptics } from "web-haptics/react";
import { useAuth } from "@/contexts/AuthContext";
import { mergeNameMaps, readCashbackNameMap, writeCashbackNameMap } from "@/lib/cashbackNameCache";

function lastNMonths(n: number): { key: string; labelRu: string; labelEn: string }[] {
  const result = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      labelRu: d.toLocaleString('ru-RU', { month: 'long' }),
      labelEn: d.toLocaleString('en-US', { month: 'long' }),
    });
  }
  return result;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type StoredName = { name: string; engName?: string };

const iconPalette = [
  { bg: 'bg-orange-100 dark:bg-orange-900/30', text: 'text-orange-500' },
  { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-500' },
  { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-500' },
  { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-500' },
  { bg: 'bg-pink-100 dark:bg-pink-900/30', text: 'text-pink-500' },
];

const CURRENT_MONTH_KEY = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
const TODAY_DAY = new Date().getDate() - 1;

function generateMonthBars(month: string): number[] {
  const seed = month.split('-').reduce((acc, part) => acc + parseInt(part, 10), 0);
  return Array.from({ length: 30 }, (_, i) => {
    const base = 30 + Math.abs(Math.sin((i + seed) * 0.7) * 55);
    return Math.round(base);
  });
}

function progressBarColor(pct: number): string {
  if (pct > 80) return 'bg-m-danger';
  if (pct > 50) return 'bg-m-warning';
  return 'bg-m-accent';
}

function SkeletonSummary() {
  return (
    <div className="mx-5 mt-4 bg-m-surface rounded-2xl p-4 animate-pulse md:mx-0 md:mt-6 md:min-h-[152px]">
      <div className="flex gap-3">
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-20 bg-m-border rounded" />
          <div className="h-7 w-28 bg-m-border rounded" />
        </div>
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-20 bg-m-border rounded" />
          <div className="h-7 w-24 bg-m-border rounded" />
        </div>
      </div>
      <div className="mt-3 h-8 bg-m-border rounded" />
    </div>
  );
}

function SkeletonCategoryRow() {
  return (
    <div className="py-3.5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-m-surface animate-pulse shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3.5 w-28 bg-m-surface rounded animate-pulse" />
          <div className="h-3 w-20 bg-m-surface rounded animate-pulse" />
        </div>
        <div className="h-4 w-16 bg-m-surface rounded animate-pulse" />
      </div>
      <div className="mt-2.5 h-[3px] bg-m-surface rounded-full animate-pulse" />
    </div>
  );
}

// Отдельный компонент для прогресс-бара — нужен для useAnimatedProgress в цикле
function CategoryProgressBar({ pct, delay }: { pct: number; delay: number }) {
  const { width, transition, ref } = useAnimatedProgress(pct, { delay });
  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      className="mt-2.5 h-[3px] rounded-full bg-m-border-subtle overflow-hidden"
    >
      <div
        className={`h-full rounded-full ${progressBarColor(pct)}`}
        style={{ width, transition }}
      />
    </div>
  );
}

// Варианты для направленного перехода контента
const contentVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 30 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -30 }),
};

export default function ClientProgress() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const userId = user?.userId ?? null;

  const months = lastNMonths(4);
  const [month, setMonth] = useState(months[months.length - 1].key);
  const [direction, setDirection] = useState(0);
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const haptic = useWebHaptics();

  const loadProgress = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      getProgress(month, i18n.language),
      getSelectedCashbacks(month, i18n.language),
    ])
      .then(async ([progress, selection]) => {
        const storedNameMap = readCashbackNameMap({ userId, period: month, language: i18n.language });
        const progressNameMap: Record<string, StoredName> = Object.fromEntries(
          progress.items.map((item) => [item.cashbackId, { name: item.name, engName: item.engName }]),
        );
        let nameMap = mergeNameMaps(storedNameMap, progressNameMap);

        const progressIds = new Set(progress.items.map(i => i.cashbackId));
        const missingForZeroItems = selection.items.some(
          (s) => s.state === 'selected' && !progressIds.has(s.cashbackId) && !nameMap[s.cashbackId],
        );

        if (missingForZeroItems) {
          try {
            const recommendations = await getCashbacks(month, i18n.language);
            const recommendedNameMap: Record<string, StoredName> = Object.fromEntries(
              recommendations.items.map((item) => [item.cashbackId, { name: item.name, engName: item.engName }]),
            );
            nameMap = mergeNameMaps(nameMap, recommendedNameMap);
            writeCashbackNameMap({ userId, period: month, language: i18n.language, nameMap });
          } catch {
            // Best-effort: keep what we have (progress + stored cache).
          }
        }

        const progressById = new Map(progress.items.map((item) => [item.cashbackId, item]));
        const selectedItems = selection.items.filter((item) => item.state === 'selected');
        const selectedProgressItems = selectedItems.flatMap((selectionItem) => {
          const existing = progressById.get(selectionItem.cashbackId);
          if (existing) return [existing];

          const stored = nameMap[selectionItem.cashbackId];
          if (!stored) return [];

          const name = i18n.language === "en" && stored.engName ? stored.engName : stored.name;

          return [{
            cashbackId: selectionItem.cashbackId,
            name,
            engName: stored.engName,
            totalSpent: 0,
            totalSaved: 0,
            spendOperations: 0,
          }];
        });
        setData({ ...progress, items: selectedProgressItems });
        setLoading(false);
      })
      .catch((err) => {
        setError(err);
        setLoading(false);
      });
  }, [month, i18n.language, userId]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const handleMonthChange = (newMonth: string) => {
    const currentIdx = months.findIndex(m => m.key === month);
    const newIdx = months.findIndex(m => m.key === newMonth);
    setDirection(newIdx > currentIdx ? 1 : -1);
    setMonth(newMonth);
    haptic.trigger("selection");
  };

  const items = (data?.items ?? []).slice().sort((a, b) => b.totalSaved - a.totalSaved);
  const totalSaved = data?.totals.totalSaved ?? 0;
  const totalSpent = data?.totals.totalSpent ?? 0;

  const moneyFormatter = useCallback(
    (n: number) => formatMoneyPrefix(Math.round(n)),
    [],
  );

  // Count-up — сбрасываются при смене target (т.е. при смене месяца)
  const { value: savedValue, ref: savedRef } = useCountUp(totalSaved, {
    duration: 800,
    startOnView: false,
    formatter: moneyFormatter,
  });
  const { value: spentValue, ref: spentRef } = useCountUp(totalSpent, {
    duration: 800,
    startOnView: false,
    formatter: moneyFormatter,
  });

  const isOffline = isApiError(error) && error.i18nKey === "errors.offline";
  const bannerTitle = isOffline ? t("state.offline.title") : t("state.error.title");
  const bannerBody = isOffline ? t("state.offline.body") : t("state.error.body");
  const showStateCard = !!error && !loading && !data;

  return (
    <ClientPageShell title={t('clientProgress.title')}>

      {/* Header */}
      <header className="h-[56px] sticky top-0 z-30 bg-m-bg px-5 flex items-center justify-between md:hidden">
        <Link
          to="/client"
          className="p-1 -ml-1 active:opacity-70 transition-opacity tap-highlight-none"
        >
          <ChevronLeft size={24} strokeWidth={2} className="text-m-text" />
        </Link>
        <span className="text-[16px] font-semibold text-m-text">{t('clientProgress.title')}</span>
        <div className="w-8" />
      </header>

      <div className="hidden md:block w-full max-w-6xl mx-auto px-6 lg:px-10 pt-8">
        <h1 className="text-[28px] font-semibold text-m-text leading-tight">{t('clientProgress.title')}</h1>
      </div>

      {/* Month tabs с layout-animated pill */}
      <div className="sticky bg-m-bg px-5 py-3 z-20 md:hidden top-[56px]">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {months.map(m => {
            const active = m.key === month;
            const label = i18n.language === 'en' ? capitalize(m.labelEn) : capitalize(m.labelRu);
            return (
              <button
                key={m.key}
                onClick={() => handleMonthChange(m.key)}
                className="relative px-4 h-[36px] rounded-full flex items-center justify-center whitespace-nowrap shrink-0"

              >
                {active && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 rounded-full bg-m-text"
                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  />
                )}
                <span
                  className={`relative z-10 text-[14px] font-medium transition-colors ${
                    active ? 'text-m-bg font-semibold' : 'text-m-text-secondary'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop month tabs */}
      <div className="hidden md:block w-full max-w-6xl mx-auto px-6 lg:px-10 mt-4">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {months.map(m => {
            const active = m.key === month;
            const label = i18n.language === 'en' ? capitalize(m.labelEn) : capitalize(m.labelRu);
            return (
              <button
                key={m.key}
                onClick={() => handleMonthChange(m.key)}
                className="relative px-4 h-[36px] rounded-full flex items-center justify-center whitespace-nowrap shrink-0 tap-highlight-none"
              >
                {active && (
                  <motion.div
                    layoutId="activeTabDesktop"
                    className="absolute inset-0 rounded-full bg-m-text"
                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  />
                )}
                <span
                  className={`relative z-10 text-[14px] font-medium transition-colors ${
                    active ? 'text-m-bg font-semibold' : 'text-m-text-secondary'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Анимированный контент при смене месяца */}
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={month}
          custom={direction}
          variants={contentVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            opacity: { duration: 0.15 },
            x: { duration: 0.25, ease },
          }}
          className="w-full md:max-w-6xl md:mx-auto md:px-6 lg:px-10"
        >
          {showStateCard ? (
            <div className="px-5 md:px-0 mt-6">
              <ClientStateCard
                title={bannerTitle}
                description={bannerBody}
                icon={isOffline ? <WifiOff size={20} /> : <AlertTriangle size={20} />}
                action={
                  <button
                    onClick={loadProgress}
                    className="h-[44px] px-5 rounded-xl bg-m-accent text-m-accent-text text-[15px] font-semibold"
                  >
                    {t("state.offline.action")}
                  </button>
                }
              />
            </div>
          ) : null}
          {error && data ? (
            <div className="px-5 md:px-0 mt-6">
              <ClientStateBanner
                title={bannerTitle}
                description={bannerBody}
                icon={isOffline ? <WifiOff size={18} /> : <AlertTriangle size={18} />}
                action={
                  <button
                    onClick={loadProgress}
                    className="h-[36px] px-4 rounded-xl bg-m-accent text-m-accent-text text-[13px] font-semibold"
                  >
                    {t("state.offline.action")}
                  </button>
                }
              />
            </div>
          ) : null}
          {!showStateCard ? (
          <div className="md:grid md:grid-cols-12 md:gap-6 md:items-start">
            <aside className="md:col-span-4 md:sticky md:top-[92px]">
              <div className="hidden md:block h-[42px]" aria-hidden="true" />
              {/* Monthly summary */}
              {loading ? (
                <SkeletonSummary />
              ) : data ? (
                <div className="mx-5 mt-4 bg-m-surface rounded-2xl p-4 md:mx-0 md:mt-6 md:min-h-[152px]">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <p className="text-[13px] text-m-text-secondary">{t('clientProgress.spent')}</p>
                      <p
                        ref={spentRef as React.Ref<HTMLParagraphElement>}
                        className="text-card-number text-m-text mt-1 num-tabular"
                      >
                        {spentValue}
                      </p>
                    </div>
                    <div className="flex-1">
                      <p className="text-[13px] text-m-text-secondary">{t('clientProgress.saved')}</p>
                      <p
                        ref={savedRef as React.Ref<HTMLParagraphElement>}
                        className="text-card-number text-m-success mt-1 num-tabular"
                      >
                        {savedValue}
                      </p>
                    </div>
                  </div>
                {/* Mini month bar chart с stagger scaleY */}
                <div className="mt-3 flex items-end gap-[2px] h-[32px]">
                  {generateMonthBars(month).map((h, i) => {
                    const isToday = month === CURRENT_MONTH_KEY && i === TODAY_DAY;
                    return (
                      <motion.div
                        key={i}
                        className="flex-1 rounded-t-[1px] bg-m-accent"
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{
                          delay: i * 0.015,
                          duration: 0.3,
                          ease,
                        }}
                        style={{
                          height: `${h}%`,
                          opacity: isToday ? 1 : 0.25 + (h / 100) * 0.5,
                          transformOrigin: 'bottom',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}
            </aside>

            <section className="md:col-span-8">
              {/* Categories list */}
              <div className="px-5 mt-6 md:px-0 md:mt-6">
                <h2 className="text-section-title text-m-text mb-4">{t('clientProgress.byCategory')}</h2>

            {loading ? (
              <div className="divide-y divide-m-border-subtle">
                {[0, 1, 2].map(i => <SkeletonCategoryRow key={i} />)}
              </div>
            ) : items.length === 0 ? (
              <motion.div
                className="flex flex-col items-center justify-center min-h-[300px] px-10 rounded-2xl bg-m-surface border border-m-border-subtle"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease }}
              >
                <motion.div
                  animate={{ y: [0, -4, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <BarChart3 size={48} strokeWidth={1.5} className="text-m-text-tertiary" />
                </motion.div>
                {month === CURRENT_MONTH_KEY ? (
                  <>
                    <p className="text-[15px] text-m-text-secondary mt-3 text-center">
                      {t('clientProgress.noCategories')}
                    </p>
                    <Link
                      to="/client/select"
                      className="mt-4 border border-m-border text-m-text rounded-xl px-5 h-[44px] text-[15px] font-medium flex items-center hover:bg-m-surface-hover transition-colors active:opacity-70"
                    >
                      {t('clientProgress.selectFirst')}
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="text-[15px] text-m-text-secondary mt-3 text-center">
                      {t('clientProgress.noData')}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleMonthChange(CURRENT_MONTH_KEY)}
                      className="mt-4 bg-m-accent text-m-accent-text rounded-xl px-5 h-[44px] text-[15px] font-medium flex items-center hover:opacity-90 transition-opacity active:opacity-80"
                    >
                      {t('clientProgress.goToCurrent')}
                    </button>
                  </>
                )}
              </motion.div>
            ) : (
              <motion.div
                className="divide-y divide-m-border-subtle"
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
              >
                {items.map((item, idx) => {
                  const pct = item.totalSpent > 0
                    ? Math.min(100, Math.round(item.totalSpent / 30000 * 100))
                    : 0;
                  const palette = iconPalette[idx % iconPalette.length];
                  const hasSpend = item.totalSpent > 0;

                  return (
                    <motion.div
                      key={item.cashbackId}
                      variants={idx < 12 ? staggerItem : undefined}
                      className="py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${palette.bg}`}>
                          <CategoryIcon
                            size={20}
                            strokeWidth={1.75}
                            className={palette.text}
                            name={item.name}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center">
                            <span className="text-[15px] font-medium text-m-text truncate">
                              {getLocalizedCashbackName(item, i18n.language)}
                            </span>
                            <span className="text-[15px] font-bold text-m-text num-tabular ml-2 shrink-0">
                              {formatMoneyPrefix(item.totalSaved)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center mt-0.5">
                            {hasSpend ? (
                              <span className="text-[12px] text-m-text-secondary">
                                {t('clientProgress.operationsCount', { count: item.spendOperations })}
                              </span>
                            ) : (
                              <span className="text-[12px] text-m-text-tertiary italic">
                                {t('status.noPurchases')}
                              </span>
                            )}
                            {hasSpend && (
                              <span className="text-[12px] text-m-text-secondary ml-2 shrink-0">
                                {t('clientProgress.savedLabel')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <CategoryProgressBar pct={pct} delay={idx * 100 + 200} />
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
              </div>
            </section>
          </div>
          ) : null}
        </motion.div>
      </AnimatePresence>

    </ClientPageShell>
  );
}
