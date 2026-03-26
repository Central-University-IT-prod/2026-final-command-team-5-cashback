import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Settings,
  LayoutGrid,
  Clock,
  TrendingUp,
  Sun,
  Moon,
  LogOut,
  Terminal,
  WifiOff,
  AlertTriangle,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  ClientStateBanner,
  ClientStateCard,
} from "@/components/ClientStateMessage";
import { isApiError } from "@/utils/apiError";
import { formatMoneyPrefix } from "@/lib/format";
import { getLocalizedCashbackName } from "@/lib/cashbackLocalization";
import type { CashbackProgressItem } from "@/api/types";
import { getErrorMessage } from "@/utils/apiError";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ClientPageShell } from "@/components/layout/ClientPageShell";

import { useCountUp } from "@/hooks/useCountUp";
import {
  useClientDashboard,
  useClientDevtoolsCashbacks,
  useSpendInCashbackMutation,
} from "@/hooks/use-client-queries";

import {
  staggerContainer,
  staggerItem,
  bottomSheet,
  backdrop,
  ease,
} from "@/lib/motion";
import { useWebHaptics } from "web-haptics/react";

function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function periodMonthName(lang: string): string {
  return new Date().toLocaleString(lang === "en" ? "en-US" : "ru-RU", {
    month: "long",
  });
}

const CURRENT_PERIOD = currentPeriod();

const iconPalette = [
  { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-500" },
  { bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-500" },
  { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-500" },
  { bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-500" },
  { bg: "bg-pink-100 dark:bg-pink-900/30", text: "text-pink-500" },
  { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-600" },
];

const WEEK_BARS = [42, 68, 55, 80, 47, 73, 60];
const TODAY_IDX = (new Date().getDay() + 6) % 7;

const mobileStaggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.06, delayChildren: 0.04 },
  },
};

const mobileLiftItem = {
  hidden: { y: 12, scale: 0.98 },
  visible: {
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease },
  },
};

// Skeleton components
function SkeletonHero() {
  return (
    <div className="pt-4 pb-6 text-center px-5">
      <div className="h-3.5 w-32 bg-m-surface rounded animate-pulse mx-auto mb-2" />
      <div className="h-[44px] w-40 bg-m-surface rounded-lg animate-pulse mx-auto mt-1" />
    </div>
  );
}

function SkeletonAnalytics() {
  return (
    <div className="px-5 mt-6 flex gap-3 md:px-0 md:mt-0 md:flex-col md:gap-4">
      <div className="flex-1 h-[120px] bg-m-surface rounded-2xl animate-pulse" />
      <div className="flex-1 h-[120px] bg-m-surface rounded-2xl animate-pulse" />
    </div>
  );
}

type SelectedCatState = { item: CashbackProgressItem; paletteIdx: number };

function SpentSheet({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CashbackProgressItem[];
}) {
  const { t, i18n } = useTranslation();
  const sorted = [...items]
    .filter((i) => i.totalSpent > 0)
    .sort((a, b) => b.totalSpent - a.totalSpent);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="spent-backdrop"
            variants={backdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            key="spent-sheet"
            variants={bottomSheet}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed bottom-0 left-0 right-0 z-50 bg-m-surface rounded-t-3xl px-5 pt-3 overflow-y-auto"
            style={{
              paddingBottom: "calc(28px + env(safe-area-inset-bottom))",
              maxHeight: "80dvh",
            }}
          >
            <div className="w-10 h-1 bg-m-border-subtle rounded-full mx-auto mb-5" />
            <h2 className="text-[17px] font-semibold text-m-text mb-4">
              {t("clientDashboard.spentSheetTitle")}
            </h2>
            {sorted.length === 0 ? (
              <p className="text-[14px] text-m-text-secondary py-6 text-center">
                {t("clientDashboard.spentNoData")}
              </p>
            ) : (
              <div className="space-y-4 mb-2">
                {sorted.map((item, idx) => {
                  const palette = iconPalette[idx % iconPalette.length];
                  const cashbackPct = Math.round(
                    (item.totalSaved / item.totalSpent) * 100,
                  );
                  return (
                    <div
                      key={item.cashbackId}
                      className="flex items-center gap-3"
                    >
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${palette.bg}`}
                      >
                        <CategoryIcon
                          size={18}
                          strokeWidth={1.75}
                          className={palette.text}
                          name={item.name}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium text-m-text truncate">
                          {getLocalizedCashbackName(item, i18n.language)}
                        </p>
                        <p className="text-[12px] text-m-text-secondary">
                          {cashbackPct}% {t("clientDashboard.cashbackLabel")}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[15px] font-semibold text-m-text num-tabular">
                          {formatMoneyPrefix(Math.round(item.totalSpent))}
                        </p>
                        <p className="text-[12px] text-m-success num-tabular">
                          +{formatMoneyPrefix(Math.round(item.totalSaved))}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <Link
              to="/client/progress"
              onClick={onClose}
              className="mt-6 flex items-center justify-center h-12 rounded-2xl bg-m-bg border border-m-border text-[15px] font-medium text-m-text active:opacity-70 transition-opacity tap-highlight-none"
            >
              {t("clientDashboard.viewHistory")}
            </Link>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ActiveSheet({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CashbackProgressItem[];
}) {
  const { t, i18n } = useTranslation();
  const MAX_SLOTS = 3;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="active-backdrop"
            variants={backdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            key="active-sheet"
            variants={bottomSheet}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed bottom-0 left-0 right-0 z-50 bg-m-surface rounded-t-3xl px-5 pt-3"
            style={{
              paddingBottom: "calc(28px + env(safe-area-inset-bottom))",
            }}
          >
            <div className="w-10 h-1 bg-m-border-subtle rounded-full mx-auto mb-5" />
            <h2 className="text-[17px] font-semibold text-m-text mb-1">
              {t("clientDashboard.activeSheetTitle")}
            </h2>
            <p className="text-[13px] text-m-text-secondary mb-5">
              {t("clientDashboard.slotsInfo", {
                count: items.length,
                total: MAX_SLOTS,
              })}
            </p>
            {/* Slot fill bars */}
            <div className="flex gap-2 mb-6">
              {Array.from({ length: MAX_SLOTS }).map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 h-1.5 rounded-full transition-colors ${
                    i < items.length ? "bg-m-accent" : "bg-m-border-subtle"
                  }`}
                />
              ))}
            </div>
            {items.length === 0 ? (
              <p className="text-[14px] text-m-text-secondary py-4 text-center mb-5">
                {t("clientDashboard.selectCta")}
              </p>
            ) : (
              <div className="space-y-4 mb-6">
                {items.map((item, idx) => {
                  const palette = iconPalette[idx % iconPalette.length];
                  return (
                    <div
                      key={item.cashbackId}
                      className="flex items-center gap-3"
                    >
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${palette.bg}`}
                      >
                        <CategoryIcon
                          size={18}
                          strokeWidth={1.75}
                          className={palette.text}
                          name={item.name}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium text-m-text">
                          {getLocalizedCashbackName(item, i18n.language)}
                        </p>
                        {item.totalSpent > 0 ? (
                          <p className="text-[12px] text-m-text-secondary">
                            {formatMoneyPrefix(Math.round(item.totalSpent))}{" "}
                            {t("clientDashboard.spentLabel")}
                          </p>
                        ) : (
                          <p className="text-[12px] text-m-text-tertiary">
                            {t("status.noPurchases")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <Link
              to="/client/select"
              onClick={onClose}
              className="flex items-center justify-center h-12 rounded-2xl bg-m-accent text-m-accent-text text-[15px] font-semibold active:opacity-80 transition-opacity tap-highlight-none"
            >
              {t("clientDashboard.changeSelection")}
            </Link>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function CategorySheet({
  selected,
  onClose,
}: {
  selected: SelectedCatState | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const item = selected?.item ?? null;
  const palette = iconPalette[(selected?.paletteIdx ?? 0) % iconPalette.length];
  const hasSpend = (item?.totalSpent ?? 0) > 0;
  const cashbackPct = hasSpend
    ? Math.round((item!.totalSaved / item!.totalSpent) * 100)
    : 0;

  return (
    <AnimatePresence>
      {item && (
        <>
          <motion.div
            key="cat-detail-backdrop"
            variants={backdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            key="cat-detail-sheet"
            variants={bottomSheet}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed bottom-0 left-0 right-0 z-50 bg-m-surface rounded-t-3xl px-5 pt-3"
            style={{
              paddingBottom: "calc(28px + env(safe-area-inset-bottom))",
            }}
          >
            <div className="w-10 h-1 bg-m-border-subtle rounded-full mx-auto mb-5" />
            {/* Icon + name */}
            <div className="flex items-center gap-4 mb-6">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${palette.bg}`}
              >
                <CategoryIcon
                  size={26}
                  strokeWidth={1.5}
                  className={palette.text}
                  name={item.name}
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-m-text-tertiary uppercase tracking-wide mb-0.5">
                  {t("clientDashboard.categorySheetTitle")}
                </p>
                <p className="text-[18px] font-semibold text-m-text leading-tight line-clamp-2">
                  {getLocalizedCashbackName(item, i18n.language)}
                </p>
              </div>
            </div>
            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-m-bg rounded-2xl p-4">
                <p className="text-[12px] text-m-text-secondary mb-1">
                  {t("clientDashboard.spentCard")}
                </p>
                <p className="text-[22px] font-bold num-tabular text-m-text leading-tight">
                  {hasSpend
                    ? formatMoneyPrefix(Math.round(item.totalSpent))
                    : "—"}
                </p>
              </div>
              <div className="bg-m-bg rounded-2xl p-4">
                <p className="text-[12px] text-m-text-secondary mb-1">
                  {t("clientProgress.saved")}
                </p>
                <p
                  className={`text-[22px] font-bold num-tabular leading-tight ${hasSpend ? "text-m-success" : "text-m-text"}`}
                >
                  {hasSpend
                    ? formatMoneyPrefix(Math.round(item.totalSaved))
                    : "—"}
                </p>
              </div>
            </div>
            {hasSpend && (
              <div className="mb-5">
                <div className="flex justify-between text-[13px] mb-2">
                  <span className="text-m-text-secondary">
                    {cashbackPct}% {t("clientDashboard.cashbackLabel")}
                  </span>
                  <span className="text-m-text-secondary">
                    {t("clientProgress.operationsCount", {
                      count: item.spendOperations,
                    })}
                  </span>
                </div>
              </div>
            )}
            {!hasSpend && (
              <p className="text-[13px]  text-m-text-tertiary text-center py-2 mb-4">
                {t("status.noPurchases")}
              </p>
            )}
            <Link
              to="/client/progress"
              onClick={onClose}
              className="flex  items-center justify-center h-12 rounded-2xl bg-m-bg border border-m-border text-[15px] font-medium text-m-text active:opacity-70 transition-opacity tap-highlight-none"
            >
              {t("clientDashboard.viewHistory")}
            </Link>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

const DEV_TOOLS_KEY = "devtools-enabled";

// DevTools — отдельный sheet, независимый от настроек
function DevToolsSheet({
  open,
  onClose,
  progressItems,
  onSpendSuccess,
}: {
  open: boolean;
  onClose: () => void;

  progressItems: CashbackProgressItem[];
  onSpendSuccess: (cashbackId: string, amount: number) => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const userId = user?.userId ?? null;
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("1000");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [error, setError] = useState<unknown>(null);
  const devCashbacksQuery = useClientDevtoolsCashbacks(
    userId,
    CURRENT_PERIOD,
    i18n.language,
    progressItems,
    open,
  );

  useEffect(() => {
    const firstCashbackId = devCashbacksQuery.data?.[0]?.cashbackId ?? "";
    setSelectedId((current) =>
      current &&
      devCashbacksQuery.data?.some((item) => item.cashbackId === current)
        ? current
        : firstCashbackId,
    );
  }, [devCashbacksQuery.data]);

  async function handleSpend() {
    const amountNum = parseFloat(amount);
    if (!selectedId || isNaN(amountNum) || amountNum <= 0) return;
    setError(null);
    setStatus("loading");
    try {
      await onSpendSuccess(selectedId, amountNum);
      setStatus("success");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (e: unknown) {
      setStatus("error");
      setError(e);
      setTimeout(() => setStatus("idle"), 3000);
    }
  }

  const errorMessage = error ? getErrorMessage(error, t, "devtools.error") : "";

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="devtools-backdrop"
            variants={backdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            key="devtools-sheet"
            variants={bottomSheet}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed bottom-0 left-0 right-0 z-50 bg-m-surface rounded-t-3xl px-5 pt-3"
            style={{
              paddingBottom: "calc(28px + env(safe-area-inset-bottom))",
            }}
          >
            <div className="w-10 h-1 bg-m-border-subtle rounded-full mx-auto mb-5" />
            <div className="flex items-center gap-2 mb-5">
              <Terminal
                size={16}
                strokeWidth={1.75}
                className="text-m-text-secondary"
              />
              <h2 className="text-[17px] font-semibold text-m-text">
                {t("devtools.title")}
              </h2>
            </div>

            <p className="text-[13px] text-m-text-secondary mb-3">
              {t("devtools.simulateSpend")}
            </p>

            {!devCashbacksQuery.data?.length ? (
              <p className="text-[14px] text-m-text-tertiary py-4 text-center">
                {t("devtools.noCashbacks")}
              </p>
            ) : (
              <div className="space-y-2">
                <Select value={selectedId} onValueChange={setSelectedId}>
                  <SelectTrigger className="w-full h-11 rounded-xl bg-m-bg border-none text-[14px] text-m-text">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {devCashbacksQuery.data.map((c) => (
                      <SelectItem key={c.cashbackId} value={c.cashbackId}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={t("devtools.amountPlaceholder")}
                  className="mobile-form-input w-full h-11 rounded-xl bg-m-bg text-m-text px-3 border-none outline-none"
                />

                <button
                  onClick={handleSpend}
                  disabled={status === "loading"}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className={`w-full h-11 rounded-xl text-[15px] font-medium transition-colors active:opacity-80 tap-highlight-none ${
                    status === "success"
                      ? "bg-m-success-subtle text-m-success"
                      : status === "error"
                        ? "bg-m-danger-subtle text-m-danger"
                        : "bg-m-accent text-m-accent-text"
                  }`}
                >
                  {status === "loading"
                    ? t("devtools.submitting")
                    : status === "success"
                      ? t("devtools.success")
                      : status === "error"
                        ? errorMessage || t("devtools.error")
                        : t("devtools.simulate")}
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// Settings bottom sheet — фиксированная высота, devtools только тоггл
function SettingsPopup({
  open,
  onClose,
  devToolsEnabled,
  onToggleDevTools,
}: {
  open: boolean;
  onClose: () => void;
  devToolsEnabled: boolean;
  onToggleDevTools: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const userId = user?.userId ?? null;
  const { theme, toggle } = useTheme();
  const haptic = useWebHaptics();

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="settings-backdrop"
            variants={backdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            key="settings-sheet"
            variants={bottomSheet}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed bottom-0 left-0 right-0 z-50 bg-m-surface rounded-t-3xl px-5 pt-3"
            style={{
              paddingBottom: "calc(28px + env(safe-area-inset-bottom))",
            }}
          >
            <div className="w-10 h-1 bg-m-border-subtle rounded-full mx-auto mb-5" />

            <h2 className="text-[17px] font-semibold text-m-text mb-5">
              {t("settings.title")}
            </h2>

            {/* Language */}
            <div className="mb-4">
              <p className="text-[13px] text-m-text-secondary mb-2">
                {t("settings.language")}
              </p>
              <div className="flex gap-2">
                {(["ru", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => {
                      i18n.changeLanguage(lang);
                      haptic.trigger("selection");
                    }}
                    className={`flex-1 h-11 rounded-xl text-[15px] font-medium transition-colors active:opacity-80 ${
                      i18n.language === lang
                        ? "bg-m-accent text-m-accent-text"
                        : "bg-m-bg text-m-text-secondary"
                    } tap-highlight-none`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme */}
            <div className="mb-4">
              <p className="text-[13px] text-m-text-secondary mb-2">
                {t("settings.theme")}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (theme === "dark") {
                      toggle();
                      haptic.trigger("light");
                    }
                  }}
                  className={`flex-1 h-11 rounded-xl text-[15px] font-medium flex items-center justify-center gap-1.5 transition-colors active:opacity-80 ${
                    theme === "light"
                      ? "bg-m-accent text-m-accent-text"
                      : "bg-m-bg text-m-text-secondary"
                  } tap-highlight-none`}
                >
                  <Sun size={16} strokeWidth={1.75} />
                  {t("settings.light")}
                </button>
                <button
                  onClick={() => {
                    if (theme === "light") {
                      toggle();
                      haptic.trigger("light");
                    }
                  }}
                  className={`flex-1 h-11 rounded-xl text-[15px] font-medium flex items-center justify-center gap-1.5 transition-colors active:opacity-80 ${
                    theme === "dark"
                      ? "bg-m-accent text-m-accent-text"
                      : "bg-m-bg text-m-text-secondary"
                  } tap-highlight-none`}
                >
                  <Moon size={16} strokeWidth={1.75} />
                  {t("settings.dark")}
                </button>
              </div>
            </div>

            {/* DevTools — только тоггл, без раскрывающейся панели */}
            <div className="pt-4 border-t border-m-border-subtle">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Terminal
                    size={14}
                    strokeWidth={1.75}
                    className="text-m-text-secondary"
                  />
                  <p className="text-[13px] text-m-text-secondary">
                    {t("devtools.title")}
                  </p>
                </div>
                <button
                  onClick={() => {
                    onToggleDevTools();
                    haptic.trigger("selection");
                  }}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className={`w-11 h-6 rounded-full transition-colors relative ${
                    devToolsEnabled ? "bg-m-accent" : "bg-m-border-subtle"
                  }`}
                >
                  <div
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all ${
                      devToolsEnabled ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default function ClientDashboard() {
  const { t, i18n } = useTranslation();
  const { logout, user } = useAuth();
  const userId = user?.userId ?? null;

  const dashboardQuery = useClientDashboard(
    userId,
    CURRENT_PERIOD,
    i18n.language,
  );
  const spendMutation = useSpendInCashbackMutation(
    userId,
    CURRENT_PERIOD,
    i18n.language,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devToolsEnabled, setDevToolsEnabled] = useState(
    () => localStorage.getItem(DEV_TOOLS_KEY) === "true",
  );
  const [devToolsSheetOpen, setDevToolsSheetOpen] = useState(false);
  const [spentSheetOpen, setSpentSheetOpen] = useState(false);
  const [activeSheetOpen, setActiveSheetOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] =
    useState<SelectedCatState | null>(null);

  function toggleDevTools() {
    setDevToolsEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(DEV_TOOLS_KEY, String(next));
      if (!next) setDevToolsSheetOpen(false);
      return next;
    });
  }
  const data = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isPending && !data;
  const error = dashboardQuery.error;

  const haptic = useWebHaptics();

  const refetchProgress = () => {
    void dashboardQuery.refetch();
  };

  const handleSpendSuccess = async (cashbackId: string, amount: number) => {
    await spendMutation.mutateAsync({ cashbackId, amount });
  };

  const monthName = periodMonthName(i18n.language);
  const totalSaved = data?.totals.totalSaved ?? 0;
  const totalSpent = data?.totals.totalSpent ?? 0;
  const activeCategoriesCount = data?.items.length ?? 0;

  // Count-up анимации
  const moneyFormatter = useCallback(
    (n: number) => formatMoneyPrefix(Math.round(n)),
    [],
  );

  const { value: heroValue, ref: heroRef } = useCountUp(totalSaved, {
    duration: 1200,
    startOnView: false,
    formatter: moneyFormatter,
  });

  const { value: spentValue, ref: spentRef } = useCountUp(totalSpent, {
    duration: 800,
    startOnView: false,
    formatter: moneyFormatter,
  });

  // Пульс первой кнопки после появления
  const [pulsed, setPulsed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPulsed(true), 700);
    return () => clearTimeout(timer);
  }, []);

  const isOffline = isApiError(error) && error.i18nKey === "errors.offline";
  const bannerTitle = isOffline
    ? t("state.offline.title")
    : t("state.error.title");
  const bannerBody = isOffline
    ? t("state.offline.body")
    : t("state.error.body");
  const showStateCard = !!error && !loading && !data;

  return (
    <ClientPageShell>
      {/* Settings (mobile only — desktop settings are in the topbar) */}
      <SettingsPopup
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        devToolsEnabled={devToolsEnabled}
        onToggleDevTools={toggleDevTools}
      />

      {/* DevTools sheet */}
      <DevToolsSheet
        open={devToolsSheetOpen}
        onClose={() => setDevToolsSheetOpen(false)}
        progressItems={data?.items ?? []}
        onSpendSuccess={handleSpendSuccess}
      />

      <SpentSheet
        open={spentSheetOpen}
        onClose={() => setSpentSheetOpen(false)}
        items={data?.items ?? []}
      />
      <ActiveSheet
        open={activeSheetOpen}
        onClose={() => setActiveSheetOpen(false)}
        items={data?.items ?? []}
      />
      <CategorySheet
        selected={selectedCategory}
        onClose={() => setSelectedCategory(null)}
      />

      {/* Header */}
      <header className="h-[56px] sticky top-0 z-30 bg-m-bg px-5 flex items-center justify-between md:hidden">
        <button
          onClick={() => {
            haptic.trigger("warning");
            logout();
          }}
          className="p-1 active:opacity-70 transition-opacity tap-highlight-none"
          aria-label={t("sidebar.logout")}
        >
          <LogOut
            size={20}
            strokeWidth={1.75}
            className="text-m-text-secondary"
          />
        </button>

        <span className="text-[16px] font-semibold text-m-text">
          {t("sidebar.appName")}
        </span>

        <button
          onClick={() => {
            haptic.trigger("light");
            setSettingsOpen(true);
          }}
          className="relative p-1 active:opacity-70 transition-opacity tap-highlight-none"
          aria-label={t("settings.title")}
        >
          <Settings
            size={20}
            strokeWidth={1.75}
            className="text-m-text-secondary"
          />
        </button>
      </header>

      {showStateCard ? (
        <div className="px-5 pt-6 md:pt-10 md:max-w-2xl md:mx-auto md:px-8">
          <ClientStateCard
            title={bannerTitle}
            description={bannerBody}
            icon={
              isOffline ? <WifiOff size={20} /> : <AlertTriangle size={20} />
            }
            action={
              <button
                onClick={refetchProgress}
                className="h-[44px] px-5 rounded-xl bg-m-accent text-m-accent-text text-[15px] font-semibold"
              >
                {t("state.offline.action")}
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="md:hidden">
            {/* Hero block */}
            {loading ? (
              <SkeletonHero />
            ) : (
              <div className="pt-4 pb-6 text-center px-5 md:text-left md:max-w-6xl md:mx-auto md:px-8 lg:px-10 md:pt-10 md:pb-8">
                <p className="text-[13px] text-m-text-secondary">
                  {t("clientDashboard.earnedIn", { month: monthName })}
                </p>
                <p
                  ref={heroRef as React.Ref<HTMLParagraphElement>}
                  className="text-hero-number text-m-text mt-1 num-tabular"
                >
                  {heroValue}
                </p>
                {totalSaved > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.8, duration: 0.4, ease }}
                    className="inline-flex items-center gap-1 mt-2 px-3 py-1 rounded-full bg-m-success-subtle"
                  >
                    <TrendingUp size={12} className="text-m-success" />
                    <span className="text-[12px] font-medium text-m-success">
                      {t("clientDashboard.categoriesActive", {
                        count: activeCategoriesCount,
                      })}
                    </span>
                  </motion.div>
                )}
              </div>
            )}

            <div className="md:w-full md:max-w-6xl md:mx-auto md:px-8 lg:px-10 md:pt-2">
              {error && data ? (
                <div className="px-5 md:px-0 mb-4">
                  <ClientStateBanner
                    title={bannerTitle}
                    description={bannerBody}
                    icon={
                      isOffline ? (
                        <WifiOff size={18} />
                      ) : (
                        <AlertTriangle size={18} />
                      )
                    }
                    action={
                      <button
                        onClick={refetchProgress}
                        className="h-[36px] px-4 rounded-xl bg-m-accent text-m-accent-text text-[13px] font-semibold"
                      >
                        {t("state.offline.action")}
                      </button>
                    }
                  />
                </div>
              ) : null}
              <div className="md:grid md:grid-cols-12 md:gap-6 md:items-start">
                {/* Quick Actions */}
                <motion.div
                  className="px-5 flex justify-center gap-8 py-2 md:px-0 md:col-span-7 md:justify-start md:gap-6 md:py-5 md:bg-m-surface md:rounded-2xl md:border md:border-m-border-subtle md:shadow-sm"
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                >
                  {/* Категории (жёлтая) */}
                  <motion.div variants={staggerItem} whileTap={{ scale: 0.93 }}>
                    <Link
                      to="/client/select"
                      className="flex flex-col items-center gap-1.5 tap-highlight-none"
                    >
                      <motion.div
                        className="w-12 h-12 rounded-full bg-m-accent flex items-center justify-center"
                        animate={{
                          boxShadow: pulsed
                            ? [
                                "0 0 0 0px rgba(255,221,45,0.4)",
                                "0 0 0 8px rgba(255,221,45,0)",
                                "0 0 0 0px rgba(255,221,45,0)",
                              ]
                            : "0 0 0 0px rgba(255,221,45,0)",
                        }}
                        transition={{ duration: 1 }}
                      >
                        <LayoutGrid
                          size={22}
                          strokeWidth={1.75}
                          className="text-m-accent-text"
                        />
                      </motion.div>
                      <span className="text-micro text-m-text">
                        {t("clientDashboard.quickCategories")}
                      </span>
                    </Link>
                  </motion.div>

                  {/* История */}
                  <motion.div variants={staggerItem} whileTap={{ scale: 0.93 }}>
                    <Link
                      to="/client/progress"
                      className="flex flex-col items-center gap-1.5 tap-highlight-none"
                    >
                      <div className="w-12 h-12 rounded-full bg-m-surface flex items-center justify-center">
                        <Clock
                          size={22}
                          strokeWidth={1.75}
                          className="text-m-text-secondary"
                        />
                      </div>
                      <span className="text-micro text-m-text-secondary">
                        {t("clientDashboard.quickHistory")}
                      </span>
                    </Link>
                  </motion.div>
                </motion.div>

                {/* Analytics */}
                <div className="md:col-span-5 md:mt-0">
                  {loading ? (
                    <SkeletonAnalytics />
                  ) : (
                    <motion.div
                      className="px-5 mt-6 flex gap-3 md:px-0 md:mt-0 md:flex-col md:gap-4"
                      variants={mobileStaggerContainer}
                      initial="hidden"
                      animate="visible"
                    >
                      {/* Spent box */}
                      <motion.div
                        variants={mobileLiftItem}
                        onClick={() => {
                          haptic.trigger("light");
                          setSpentSheetOpen(true);
                        }}
                        className="flex-1 bg-m-surface rounded-2xl p-4 md:border md:border-m-border-subtle md:shadow-sm cursor-pointer active:opacity-75 transition-opacity tap-highlight-none"
                      >
                        <p className="text-[13px] text-m-text-secondary">
                          {t("clientDashboard.spentCard")}
                        </p>
                        <p
                          ref={spentRef as React.Ref<HTMLParagraphElement>}
                          className="text-card-number text-m-text mt-1 num-tabular"
                        >
                          {spentValue}
                        </p>
                        {/* Mini week bar chart */}
                        <div className="mt-3 flex items-end gap-[3px] h-[28px]">
                          {WEEK_BARS.map((h, i) => (
                            <motion.div
                              key={i}
                              className="flex-1 rounded-t-sm bg-m-accent"
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{
                                delay: i * 0.04,
                                duration: 0.3,
                                ease,
                              }}
                              style={{
                                height: `${h}%`,
                                opacity: i === TODAY_IDX ? 1 : 0.35,
                                transformOrigin: "bottom",
                              }}
                            />
                          ))}
                        </div>
                      </motion.div>

                      {/* Categories box */}
                      <motion.div
                        variants={mobileLiftItem}
                        onClick={() => {
                          haptic.trigger("light");
                          setActiveSheetOpen(true);
                        }}
                        className="flex-1 bg-m-surface rounded-2xl p-4 md:border md:border-m-border-subtle md:shadow-sm cursor-pointer active:opacity-75 transition-opacity tap-highlight-none"
                      >
                        <p className="text-[13px] text-m-text-secondary">
                          {t("clientDashboard.activeCard")}
                        </p>
                        <p className="text-card-number text-m-text mt-1 num-tabular">
                          {activeCategoriesCount}
                        </p>
                        <p className="text-[12px] text-m-text-tertiary mt-0.5">
                          {t("clientDashboard.ofAvailable")}
                        </p>
                      </motion.div>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>

            {/* My Categories */}
            <div className="mt-6 pb-4">
              <div className="px-5 flex justify-between items-center mb-4">
                <span className="text-section-title text-m-text">
                  {t("clientDashboard.myCategories")}
                </span>
                <Link
                  to="/client/select"
                  className="text-[13px] font-medium text-m-blue active:opacity-70 transition-opacity tap-highlight-none"
                >
                  {t("clientDashboard.all")}
                </Link>
              </div>

              {loading ? (
                <div className="pl-5 flex gap-3 overflow-x-hidden pb-2">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="min-w-[168px] flex-shrink-0 bg-m-surface rounded-2xl p-4 animate-pulse"
                    >
                      <div className="w-10 h-10 rounded-full bg-m-border mb-3" />
                      <div className="h-3.5 w-20 bg-m-border rounded mb-2" />
                      <div className="h-6 w-16 bg-m-border rounded mb-1" />
                      <div className="h-3 w-14 bg-m-border rounded mb-4" />
                      <div className="h-[3px] bg-m-border rounded" />
                    </div>
                  ))}
                </div>
              ) : data && data.items.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease }}
                  className="px-5 flex flex-col items-center text-center py-8"
                >
                  <div className="w-14 h-14 rounded-full bg-m-surface flex items-center justify-center mb-3">
                    <LayoutGrid
                      size={28}
                      strokeWidth={1.5}
                      className="text-m-text-tertiary"
                    />
                  </div>
                  <p className="text-[15px] font-medium text-m-text">
                    {t("clientDashboard.selectCta")}
                  </p>
                  <Link
                    to="/client/select"
                    className="mt-4 h-[44px] px-5 border border-m-border rounded-xl text-[15px] font-medium text-m-text flex items-center active:opacity-70 transition-opacity tap-highlight-none"
                  >
                    {t("clientDashboard.selectCategoriesBtn")}
                  </Link>
                </motion.div>
              ) : (
                <motion.div
                  className="pl-5 flex gap-3 overflow-x-auto scrollbar-hide pb-2 snap-x snap-mandatory scroll-pl-5"
                  variants={mobileStaggerContainer}
                  initial="hidden"
                  animate="visible"
                >
                  {(data?.items ?? []).map((item, idx) => {
                    const hasSpend = item.totalSpent > 0;
                    const cashbackPct = hasSpend
                      ? Math.round((item.totalSaved / item.totalSpent) * 100)
                      : 0;
                    const palette = iconPalette[idx % iconPalette.length];

                    return (
                      <motion.div
                        key={item.cashbackId}
                        variants={idx < 6 ? mobileLiftItem : undefined}
                        onClick={() => {
                          haptic.trigger("light");
                          setSelectedCategory({ item, paletteIdx: idx });
                        }}
                        className="min-w-[168px] flex-shrink-0 snap-start bg-m-surface rounded-2xl p-4 flex flex-col cursor-pointer active:opacity-80 transition-opacity tap-highlight-none"
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${palette.bg}`}
                        >
                          <CategoryIcon
                            size={20}
                            strokeWidth={1.75}
                            className={palette.text}
                            name={item.name}
                          />
                        </div>
                        <p className="text-[14px] font-medium text-m-text mt-2.5 line-clamp-2 min-h-[40px]">
                          {getLocalizedCashbackName(item, i18n.language)}
                        </p>
                        <p
                          className={`text-[22px] font-bold mt-1 num-tabular leading-tight ${hasSpend ? "text-m-success" : "text-m-text-tertiary"}`}
                        >
                          {hasSpend
                            ? formatMoneyPrefix(Math.round(item.totalSaved))
                            : "—"}
                        </p>
                        <p className="text-[12px] text-m-text-secondary mt-0.5">
                          {hasSpend
                            ? `${cashbackPct}% ${t("clientDashboard.cashbackLabel")}`
                            : t("status.noPurchases")}
                        </p>
                      </motion.div>
                    );
                  })}
                  <div className="min-w-5 shrink-0" />
                </motion.div>
              )}
            </div>
          </div>

          {/* Desktop layout */}
          <div className="hidden md:block w-full">
            <div className="mx-auto w-full max-w-6xl px-6 lg:px-10 2xl:px-16 pt-10 pb-12">
              <div className="grid grid-cols-12 gap-6 items-stretch">
                {/* Earned */}
                <div className="col-span-12 md:col-span-4 rounded-3xl bg-m-surface border border-m-border-subtle shadow-sm p-6 h-full min-h-[240px] flex flex-col">
                  <p className="text-[13px] text-m-text-secondary">
                    {t("clientDashboard.earnedIn", { month: monthName })}
                  </p>
                  <p
                    ref={heroRef as React.Ref<HTMLParagraphElement>}
                    className="mt-2 text-[64px] leading-[1.0] font-bold tracking-tight text-m-text num-tabular"
                  >
                    {heroValue}
                  </p>

                  <div className="mt-auto pt-6">
                    <Link
                      to="/client/select"
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-m-accent text-m-accent-text text-[13px] font-semibold hover:opacity-95 transition-opacity tap-highlight-none"
                    >
                      <LayoutGrid size={16} strokeWidth={1.75} />
                      <span>{t("clientDashboard.selectCategoriesBtn")}</span>
                    </Link>
                  </div>
                </div>

                {/* Spent */}
                <div className="col-span-12 md:col-span-4 rounded-3xl bg-m-surface border border-m-border-subtle shadow-sm p-6 h-full min-h-[240px] flex flex-col">
                  <p className="text-[13px] text-m-text-secondary">
                    {t("clientDashboard.spentCard")}
                  </p>
                  <p className="mt-2 text-[52px] leading-[1.0] font-bold tracking-tight text-m-text num-tabular">
                    {spentValue}
                  </p>
                  <div className="mt-auto pt-4 flex items-end gap-[3px] h-[56px]">
                    {WEEK_BARS.map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-t-sm bg-m-accent"
                        style={{
                          height: `${h}%`,
                          opacity: i === TODAY_IDX ? 1 : 0.35,
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Active */}
                <div className="col-span-12 md:col-span-4 rounded-3xl bg-m-surface border border-m-border-subtle shadow-sm p-6 h-full min-h-[240px] flex flex-col">
                  <p className="text-[13px] text-m-text-secondary">
                    {t("clientDashboard.activeCard")}
                  </p>
                  <p className="mt-2 text-[52px] leading-[1.0] font-bold tracking-tight text-m-text num-tabular">
                    {activeCategoriesCount}
                  </p>
                  <p className="mt-auto text-[13px] text-m-text-secondary">
                    {t("clientDashboard.ofAvailable")}
                  </p>
                </div>
              </div>

              {/* My Categories */}
              <div className="mt-6 rounded-3xl bg-m-surface border border-m-border-subtle shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[16px] font-semibold text-m-text">
                    {t("clientDashboard.myCategories")}
                  </span>
                  <Link
                    to="/client/select"
                    className="text-[13px] font-medium text-m-blue hover:opacity-90 transition-opacity tap-highlight-none"
                  >
                    {t("clientDashboard.all")}
                  </Link>
                </div>

                <AnimatePresence mode="wait">
                  {loading ? (
                    <motion.div
                      key="cat-skeleton-desktop"
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="grid grid-cols-3 gap-4"
                    >
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="bg-m-bg rounded-2xl p-4 border border-m-border animate-pulse"
                        >
                          <div className="w-10 h-10 rounded-full bg-m-surface mb-3" />
                          <div className="h-3.5 w-24 bg-m-surface rounded mb-2" />
                          <div className="h-7 w-20 bg-m-surface rounded mb-1" />
                          <div className="h-3 w-16 bg-m-surface rounded mb-4" />
                          <div className="h-[3px] bg-m-surface rounded" />
                        </div>
                      ))}
                    </motion.div>
                  ) : data && data.items.length === 0 ? (
                    <motion.div
                      key="cat-empty-desktop"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, ease }}
                      className="flex items-center justify-between gap-6 rounded-2xl bg-m-bg border border-m-border p-6"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-m-surface flex items-center justify-center">
                          <LayoutGrid
                            size={22}
                            strokeWidth={1.5}
                            className="text-m-text-tertiary"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-m-text">
                            {t("clientDashboard.selectCta")}
                          </p>
                          <p className="text-[13px] text-m-text-secondary mt-0.5">
                            {t("clientSelect.selectPlaceholder")}
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/client/select"
                        className="h-[44px] px-5 bg-m-accent text-m-accent-text rounded-2xl text-[14px] font-semibold flex items-center shrink-0 hover:opacity-95 transition-opacity tap-highlight-none"
                      >
                        {t("clientDashboard.selectCategoriesBtn")}
                      </Link>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="cat-content-desktop"
                      className="grid grid-cols-3 gap-3"
                      variants={staggerContainer}
                      initial="hidden"
                      animate="visible"
                    >
                      {(data?.items ?? []).map((item, idx) => {
                        const hasSpend = item.totalSpent > 0;
                        const cashbackPct = hasSpend
                          ? Math.round(
                              (item.totalSaved / item.totalSpent) * 100,
                            )
                          : 0;
                        const palette = iconPalette[idx % iconPalette.length];

                        return (
                          <motion.div
                            key={item.cashbackId}
                            variants={idx < 12 ? staggerItem : undefined}
                            className="bg-m-bg rounded-2xl p-3 border border-m-border flex items-center gap-3"
                          >
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${palette.bg}`}
                            >
                              <CategoryIcon
                                size={20}
                                strokeWidth={1.75}
                                className={palette.text}
                                name={item.name}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-m-text truncate">
                                {getLocalizedCashbackName(item, i18n.language)}
                              </p>
                              <p
                                className={`text-[20px] font-bold num-tabular leading-tight ${hasSpend ? "text-m-success" : "text-m-text-tertiary"}`}
                              >
                                {hasSpend
                                  ? formatMoneyPrefix(
                                      Math.round(item.totalSaved),
                                    )
                                  : "—"}
                              </p>
                              <p className="text-[12px] text-m-text-secondary">
                                {hasSpend
                                  ? `${cashbackPct}% ${t("clientDashboard.cashbackLabel")}`
                                  : t("status.noPurchases")}
                              </p>
                            </div>
                          </motion.div>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </>
      )}

      {/* DevTools FAB — плавающая кнопка, видна только когда devtools включены */}
      <AnimatePresence>
        {devToolsEnabled && (
          <motion.button
            key="devtools-fab"
            initial={{ opacity: 0, scale: 0.8, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 8 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            onClick={() => setDevToolsSheetOpen(true)}
            style={{
              WebkitTapHighlightColor: "transparent",
              bottom: "calc(56px + env(safe-area-inset-bottom) + 12px)",
            }}
            className="fixed right-4 z-40 flex items-center gap-1.5 h-9 px-3 rounded-full bg-m-surface border border-m-border shadow-sm text-m-text-secondary active:opacity-70 transition-opacity tap-highlight-none md:hidden"
          >
            <Terminal size={14} strokeWidth={1.75} />
            <span className="text-[13px] font-medium">
              {t("devtools.title")}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </ClientPageShell>
  );
}
