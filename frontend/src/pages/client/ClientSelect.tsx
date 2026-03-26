import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ChevronLeft, Info, XCircle, WifiOff, AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { getCashbacks, selectCashbacks } from "@/api/clientApi";
import type {
  PersonalizedCashbacksResponse,
  RecommendedCashbackItem,
} from "@/api/types";
import { useQueryClient } from "@tanstack/react-query";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ClientPageShell } from "@/components/layout/ClientPageShell";
import { ClientStateBanner, ClientStateCard } from "@/components/ClientStateMessage";
import { isApiError } from "@/utils/apiError";
import {
  staggerContainer,
  staggerItem,
  bottomSheet,
  backdrop,
  shake,
} from "@/lib/motion";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import { useWebHaptics } from "web-haptics/react";
import { ClientCashbackOfferCard } from "@/components/client/ClientCashbackOfferCard";
import { useAuth } from "@/contexts/AuthContext";
import { writeCashbackNameMap } from "@/lib/cashbackNameCache";
import { clientQueryKeys } from "@/hooks/use-client-queries";

function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function periodLabel(period: string, lang: string): string {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString(
    lang === "en" ? "en-US" : "ru-RU",
    {
      month: "long",
      year: "numeric",
    },
  );
}

const SELECTION_PERIOD = currentPeriod();

const iconPalette = [
  { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-500" },
  { bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-500" },
  { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-500" },
  { bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-500" },
  { bg: "bg-pink-100 dark:bg-pink-900/30", text: "text-pink-500" },
];

function SkeletonCard() {
  return (
    <div className="bg-m-surface rounded-2xl p-3.5 animate-pulse">
      <div className="w-9 h-9 rounded-full bg-m-border mb-2.5" />
      <div className="h-3.5 w-24 bg-m-border rounded mb-1.5" />
      <div className="h-3 w-16 bg-m-border rounded mb-3" />
      <div className="h-9 w-full bg-m-border rounded-xl" />
    </div>
  );
}

function ConfirmBottomSheet({
  items,
  offer,
  selected,
  onConfirm,
  onCancel,
  period,
  lang,
}: {
  items: RecommendedCashbackItem[];
  offer: PersonalizedCashbacksResponse;
  selected: Set<string>;
  onConfirm: () => void;
  onCancel: () => void;
  period: string;
  lang: string;
}) {
  const { t } = useTranslation();
  const selectedItems = items.filter((i) => selected.has(i.cashbackId));
  const palette = iconPalette;
  const localizedName = (item: RecommendedCashbackItem) =>
    getLocalizedCashbackName(item, lang);

  return (
    <div className="contents">
      {/* Backdrop */}
      <motion.div
        variants={backdrop}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="fixed inset-0 bg-black/40 z-50 backdrop-blur-sm"
        onClick={onCancel}
      />
      {/* Centered modal */}
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          className="w-full max-w-[720px] max-h-[80vh] overflow-hidden rounded-2xl bg-m-bg shadow-[0_24px_80px_rgba(0,0,0,0.18)]"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.99 }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
        >
          <motion.div
            className="flex max-h-[80vh] flex-col overflow-y-auto px-5 pt-4 pb-[calc(24px+env(safe-area-inset-bottom))] md:px-8 md:pt-7"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            <h2 className="text-[20px] font-semibold text-m-text text-center">
              {t("clientSelect.confirmTitle")}
            </h2>

            <div className="mt-4 flex flex-col gap-3">
              {selectedItems.map((item, idx) => (
                <motion.div
                  key={item.cashbackId}
                  variants={staggerItem}
                  className="flex items-center gap-3"
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${palette[idx % palette.length].bg}`}
                  >
                    <CategoryIcon
                      size={18}
                      strokeWidth={1.75}
                      className={palette[idx % palette.length].text}
                      name={localizedName(item)}
                    />
                  </div>
                  <span className="flex-1 text-[15px] font-medium text-m-text">
                    {localizedName(item)}
                  </span>
                  <span className="text-[16px] font-bold text-m-accent-strong">
                    {item.predictedCashbackPercent}%
                  </span>
                </motion.div>
              ))}
            </div>

            <div className="border-t border-m-border-subtle my-4" />

            <p className="text-[13px] text-m-text-secondary text-center">
              {t("clientSelect.validUntil", {
                period: periodLabel(period, lang),
              })}
            </p>

            <motion.button
              variants={staggerItem}
              whileTap={{ scale: 0.97 }}
              onClick={onConfirm}
              className="mt-4 w-full h-[52px] bg-m-accent text-m-accent-text rounded-[14px] text-[16px] font-semibold active:opacity-90 transition-opacity tap-highlight-none"
            >
              {t("clientSelect.confirm")}
            </motion.button>
            <motion.button
              variants={staggerItem}
              onClick={onCancel}
              className="mt-2 w-full h-[44px] text-m-text-secondary text-[15px] font-medium active:opacity-70 transition-opacity tap-highlight-none"
            >
              {t("clientSelect.edit")}
            </motion.button>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function ClientSelect() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.userId ?? null;
  const queryClient = useQueryClient();

  const [offer, setOffer] = useState<PersonalizedCashbacksResponse | null>(
    null,
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [noOffers, setNoOffers] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const haptic = useWebHaptics();

  // Shake-состояния
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [shakeCounter, setShakeCounter] = useState(false);

  const loadOffers = useCallback(() => {
    setLoading(true);
    setError(null);
    setNoOffers(false);
    getCashbacks(SELECTION_PERIOD, i18n.language)
      .then((data) => {
        setOffer(data);
        setLoading(false);
      })
      .catch((err: { status?: number }) => {
        if (err.status === 409) {
          setNoOffers(true);
        } else {
          setError(err);
        }
        setLoading(false);
      });
  }, [i18n.language]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const selectionLimit = offer?.selectionLimit ?? 3;

  const toggleItem = (cashbackId: string, budgetState: string) => {
    if (budgetState === "exhausted") return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(cashbackId)) {
        next.delete(cashbackId);
        haptic.trigger("light");
      } else if (next.size < selectionLimit) {
        next.add(cashbackId);
        haptic.trigger("light");
      } else {
        // Лимит — shake
        setShakingId(cashbackId);
        setShakeCounter(true);
        haptic.trigger("warning");
        setTimeout(() => {
          setShakingId(null);
          setShakeCounter(false);
        }, 500);
      }
      return next;
    });
  };

  const handleConfirm = async () => {
    if (!offer) return;
    setSubmitting(true);
    setShowSheet(false);
    try {
      await selectCashbacks(
        {
          period: SELECTION_PERIOD,
          recommendationSessionId: offer.recommendationSessionId,
          cashbackIds: Array.from(selected),
        },
        `idem-${Date.now()}`,
      );
      const nameMap: Record<string, { name: string; engName?: string }> = {};
      offer.items.forEach((item) => {
        if (selected.has(item.cashbackId)) {
          const inferredEngName = getLocalizedCashbackName(item, "en");
          nameMap[item.cashbackId] = {
            name: getLocalizedCashbackName(item, "ru"),
            engName: item.engName?.trim()
              ? item.engName
              : inferredEngName !== item.name
                ? inferredEngName
                : undefined,
          };
        }
      });
      writeCashbackNameMap({
        userId,
        period: SELECTION_PERIOD,
        language: i18n.language,
        nameMap,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: clientQueryKeys.dashboard(userId ?? "anonymous", SELECTION_PERIOD, i18n.language),
        }),
        queryClient.invalidateQueries({
          queryKey: clientQueryKeys.devtoolsCashbacks(userId ?? "anonymous", SELECTION_PERIOD, i18n.language),
        }),
      ]);
      haptic.trigger("success");
      navigate("/client/progress");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCount = selected.size;
  const hasSelection = selectedCount > 0;

  const items = offer?.items ?? [];
  const selectedItems = items.filter((i) => selected.has(i.cashbackId));

  const currentMonthName = new Date().toLocaleString(
    i18n.language === "en" ? "en-US" : "ru-RU",
    { month: "long" },
  );

  const isOffline = isApiError(error) && error.i18nKey === "errors.offline";
  const bannerTitle = isOffline ? t("state.offline.title") : t("state.error.title");
  const bannerBody = isOffline ? t("state.offline.body") : t("state.error.body");
  const showStateCard = !!error && !loading && !offer;

  return (
    <ClientPageShell
      title={t("nav.selectCategories")}
      mobileBottomPaddingClassName="pb-[calc(env(safe-area-inset-bottom)+72px)] md:pb-0"
    >
      {/* Header */}
      <header className="h-[56px] sticky top-0 z-30 bg-m-bg px-5 flex items-center md:hidden">
        <Link
          to="/client"
          className="p-1 -ml-1 active:opacity-70 transition-opacity tap-highlight-none"
        >
          <ChevronLeft size={24} strokeWidth={2} className="text-m-text" />
        </Link>

        <span className="flex-1 text-center text-[16px] font-semibold text-m-text">
          {t("nav.selectCategories")}
        </span>

        {/* Selection counter с shake */}
        <motion.div
          variants={shake}
          animate={shakeCounter ? "shake" : "idle"}
          className={`px-2.5 py-0.5 rounded-full ${
            selectedCount === 0 ? "bg-m-surface" : "bg-m-accent"
          }`}
        >
          <span
            className={`text-[13px] font-bold ${selectedCount === 0 ? "text-m-text-secondary" : "text-m-accent-text"}`}
          >
            {selectedCount}/{selectionLimit}
          </span>
        </motion.div>
      </header>

      {/* Desktop header */}
      <div className="hidden md:flex w-full max-w-6xl px-6 lg:px-10 pt-8 pb-4 items-center justify-between gap-4 mx-auto">
        <div>
          <Link
            to="/client"
            className="text-sm font-medium text-m-text-secondary hover:text-m-text transition-colors"
          >
            {t("nav.home")}
          </Link>
          <h1 className="text-[28px] font-semibold text-m-text leading-tight mt-1">
            {t("nav.selectCategories")}
          </h1>
        </div>
        <div className="flex items-center gap-3 bg-m-surface rounded-full px-4 py-2 border border-m-border">
          <span className="text-sm font-semibold text-m-text">
            {t("clientSelect.selectedCount", {
              count: selectedCount,
              limit: selectionLimit,
            })}
          </span>
        </div>
      </div>

      <div className="w-full max-w-6xl px-5 md:px-6 lg:px-10 pb-16 md:pb-20 mx-auto">
        {showStateCard ? (
          <div className="mt-8">
            <ClientStateCard
              title={bannerTitle}
              description={bannerBody}
              icon={isOffline ? <WifiOff size={20} /> : <AlertTriangle size={20} />}
              action={
                <button
                  onClick={loadOffers}
                  className="h-[44px] px-5 rounded-xl bg-m-accent text-m-accent-text text-[15px] font-semibold"
                >
                  {t("state.offline.action")}
                </button>
              }
            />
          </div>
        ) : null}
        {!showStateCard ? (
          <>
            {/* Info banner */}
            <div className="mt-3 mb-4 bg-m-surface rounded-xl p-3 flex items-start gap-2.5 md:mt-4 md:mb-6">
              <Info
                size={16}
                strokeWidth={1.75}
                className="text-m-text-secondary mt-0.5 shrink-0"
              />
              <div className="flex-1">
                <p className="text-[13px] text-m-text-secondary leading-snug">
                  {t("clientSelect.infoBanner", {
                    limit: selectionLimit,
                    month: currentMonthName,
                  })}
                </p>
                {offer?.allCandidates && offer.allCandidates.length > 0 && (
                  <Link
                    to="/client/ml-stats"
                    state={{ offer }}
                    className="inline-block mt-2 text-[13px] font-medium text-m-accent-strong hover:underline"
                  >
                    {t("clientSelect.mlStatsLink")}
                  </Link>
                )}
              </div>
            </div>

            {error && offer ? (
              <div className="mb-5">
                <ClientStateBanner
                  title={bannerTitle}
                  description={bannerBody}
                  icon={isOffline ? <WifiOff size={18} /> : <AlertTriangle size={18} />}
                  action={
                    <button
                      onClick={loadOffers}
                      className="h-[36px] px-4 rounded-xl bg-m-accent text-m-accent-text text-[13px] font-semibold"
                    >
                      {t("state.offline.action")}
                    </button>
                  }
                />
              </div>
            ) : null}
            {loading ? (
              <div className="space-y-6">
            <div className="h-6 w-24 bg-m-surface rounded animate-pulse mt-2" />
            <div className="flex gap-3 overflow-x-hidden md:grid md:grid-cols-3 md:gap-4">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="min-w-[240px] bg-m-surface rounded-2xl p-4 animate-pulse md:min-w-0"
                >
                  <div className="w-11 h-11 rounded-full bg-m-border mb-3" />
                  <div className="h-3.5 w-28 bg-m-border rounded mb-1.5" />
                  <div className="h-7 w-16 bg-m-border rounded mb-1" />
                  <div className="h-3 w-24 bg-m-border rounded mb-3" />
                  <div className="h-10 w-full bg-m-border rounded-xl" />
                </div>
              ))}
            </div>
            <div className="h-6 w-36 bg-m-surface rounded animate-pulse" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4 lg:gap-5">
              {[0, 1, 2, 3].map((i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          </div>
        ) : noOffers ? (
          <div className="flex flex-col items-center justify-center min-h-[300px] px-10">
            <XCircle
              size={48}
              strokeWidth={1.5}
              className="text-m-text-tertiary"
            />
            <p className="text-[15px] text-m-text-secondary mt-3 text-center">
              {t("clientSelect.noOffersTitle")}
            </p>
            <p className="text-[13px] text-m-text-tertiary mt-1 text-center">
              {t("clientSelect.noOffersDesc")}
            </p>
          </div>
        ) : (
          <div className="md:grid md:grid-cols-12 md:gap-6 md:items-start">
            <div className="md:col-span-8 lg:col-span-9">
              {/* All categories grid */}
              <div className="px-5 md:px-0 mt-2">
                <h2 className="text-section-title text-m-text mb-4">
                  {t("clientSelect.allCategories")}
                </h2>
                <motion.div
                  className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4 lg:gap-5 md:auto-rows-fr md:items-stretch"
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                >
                  {items.map((item, idx) => {
                    const isSelected = selected.has(item.cashbackId);
                    const isExhausted = item.budgetState === "exhausted";
                    const isLow = item.budgetState === "low";
                    const palette = iconPalette[idx % iconPalette.length];
                    const isShaking = shakingId === item.cashbackId;

                    return (
                      // Внешний div — только stagger entrance
                      <motion.div
                        key={item.cashbackId}
                        variants={idx < 12 ? staggerItem : undefined}
                      >
                        {/* Внутренний div — интерактивные состояния (shake / selectBounce) */}
                        <motion.div
                          animate={
                            isShaking
                              ? "shake"
                              : isSelected
                                ? "selected"
                                : "idle"
                          }
                          variants={{
                            idle: { scale: 1, x: 0 },
                            selected: {
                              scale: [1, 1.05, 0.97, 1],
                              x: 0,
                              transition: { duration: 0.35 },
                            },
                            shake: {
                              x: [0, -8, 8, -6, 6, -3, 3, 0],
                              scale: 1,
                              transition: { duration: 0.4 },
                            },
                          }}
                          whileTap={isExhausted ? undefined : { scale: 0.97 }}
                        >
                          <ClientCashbackOfferCard
                            title={getLocalizedCashbackName(item, i18n.language)}
                            subtitle={item.subtitle}
                            subtitleTooltip
                            predictedCashbackPercent={item.predictedCashbackPercent}
                            budgetState={item.budgetState}
                            palette={palette}
                            selected={isSelected}
                            interactive
                            showIndicator={false}
                            iconName={getLocalizedCashbackName(item, i18n.language)}
                            onClick={() =>
                              toggleItem(item.cashbackId, item.budgetState)
                            }
                          />
                        </motion.div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </div>
            </div>

            <aside className="hidden md:block md:col-span-4 lg:col-span-3">
              <div className="sticky top-[92px] rounded-3xl bg-m-surface border border-m-border-subtle shadow-sm p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-semibold text-m-text-secondary">
                    {t("clientSelect.selectedCount", {
                      count: selectedCount,
                      limit: selectionLimit,
                    })}
                  </p>
                  <span className="text-[12px] font-semibold text-m-text">
                    {selectedCount}/{selectionLimit}
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {selectedItems.length === 0 ? (
                    <div className="rounded-2xl bg-m-bg border border-m-border p-4">
                      <p className="text-[13px] text-m-text-secondary">
                        {t("clientSelect.selectPlaceholder")}
                      </p>
                    </div>
                  ) : (
                    selectedItems.map((item, idx) => {
                      const palette = iconPalette[idx % iconPalette.length];
                      const title = getLocalizedCashbackName(item, i18n.language);
                      return (
                        <div
                          key={item.cashbackId}
                          className="flex items-center gap-3"
                        >
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${palette.bg}`}
                          >
                            <CategoryIcon
                              size={18}
                              strokeWidth={1.75}
                              className={palette.text}
                              name={title}
                            />
                          </div>
                          <span className="flex-1 text-[14px] font-medium text-m-text truncate">
                            {title}
                          </span>
                          <span className="text-[14px] font-bold text-m-accent-strong">
                            {item.predictedCashbackPercent}%
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t border-m-border-subtle my-5" />

                <p className="text-[12px] text-m-text-secondary text-center">
                  {t("clientSelect.validUntil", {
                    period: periodLabel(SELECTION_PERIOD, i18n.language),
                  })}
                </p>

                <button
                  onClick={() =>
                    hasSelection && !submitting && setShowSheet(true)
                  }
                  disabled={!hasSelection || submitting}
                  className={`mt-4 w-full h-[52px] rounded-2xl text-[15px] font-semibold transition-colors ${
                    hasSelection
                      ? "bg-m-accent text-m-accent-text hover:bg-m-accent-hover"
                      : "bg-m-bg text-m-text-tertiary border border-m-border cursor-not-allowed"
                  }`}
                >
                  {submitting
                    ? t("clientSelect.saving")
                    : t("clientSelect.confirm")}
                </button>
              </div>
            </aside>
          </div>
        )}
          </>
        ) : null}
      </div>

      {/* Floating CTA */}
      <div className="fixed left-0 right-0 z-30 px-5 py-3 md:hidden bottom-[env(safe-area-inset-bottom)]">
        <div className="backdrop-blur-lg bg-m-bg/80">
          <AnimatePresence mode="wait">
            {hasSelection ? (
              <motion.button
                key="confirm"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 20, opacity: 0 }}
                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  if (!submitting) {
                    haptic.trigger("medium");
                    setShowSheet(true);
                  }
                }}
                disabled={submitting}
                className="w-full h-[52px] bg-m-accent text-m-accent-text rounded-[14px] text-[16px] font-semibold"
              >
                {submitting ? (
                  t("clientSelect.saving")
                ) : (
                  <>
                    {t("clientSelect.confirm")}&nbsp;(
                    <motion.span
                      key={selectedCount}
                      initial={{ scale: 1.3, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.2 }}
                      className="inline-block"
                    >
                      {selectedCount}
                    </motion.span>
                    )
                  </>
                )}
              </motion.button>
            ) : (
              <motion.button
                key="placeholder"
                initial={{ opacity: 1 }}
                exit={{ y: 20, opacity: 0 }}
                disabled
                className="w-full h-[52px] bg-m-surface text-m-text-tertiary rounded-[14px] text-[16px] font-semibold cursor-not-allowed"
              >
                {t("clientSelect.selectPlaceholder")}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Confirm bottom sheet */}
      <AnimatePresence>
        {showSheet && offer && (
          <ConfirmBottomSheet
            items={items}
            offer={offer}
            selected={selected}
            onConfirm={handleConfirm}
            onCancel={() => setShowSheet(false)}
            period={SELECTION_PERIOD}
            lang={i18n.language}
          />
        )}
      </AnimatePresence>

    </ClientPageShell>
  );
}
