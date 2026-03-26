import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { LogOut, Moon, Settings, Sun, Terminal } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useClientDevtoolsCashbacks,
  useSpendInCashbackMutation,
} from "@/hooks/use-client-queries";

const CURRENT_PERIOD = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
const DEV_TOOLS_KEY = "devtools-enabled";
export function ClientDesktopTopbar({ title: _title }: { title?: string }) {
  const { t, i18n } = useTranslation();
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [devToolsEnabled, setDevToolsEnabled] = useState(
    () => localStorage.getItem(DEV_TOOLS_KEY) === "true",
  );

  function toggleDevTools() {
    setDevToolsEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(DEV_TOOLS_KEY, String(next));
      if (!next) setDevToolsOpen(false);
      return next;
    });
  }

  const navItems = [
    { to: "/client", label: t("nav.home"), end: true },
    { to: "/client/select", label: t("nav.selectCategories") },
    { to: "/client/progress", label: t("nav.progress") },
  ] as const;

  return (
    <>
      <header className="hidden md:block sticky top-0 z-40 w-full border-b border-m-border-subtle bg-m-bg/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center px-6 lg:px-10 2xl:max-w-7xl 2xl:px-16">
          <div className="flex-1" />

          <nav className="flex items-center gap-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `h-9 px-3 rounded-full text-[13px] font-medium inline-flex shrink-0 whitespace-nowrap items-center transition-colors ${
                    isActive
                      ? "bg-m-text text-m-bg"
                      : "text-m-text-secondary hover:bg-m-surface hover:text-m-text"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex-1 flex items-center justify-end gap-1">
            {devToolsEnabled && (
              <button
                onClick={() => setDevToolsOpen(true)}
                className="h-9 px-3 rounded-full text-[13px] font-medium text-m-text-secondary hover:bg-m-surface hover:text-m-text transition-colors inline-flex items-center gap-1.5 tap-highlight-none"
              >
                <Terminal size={14} strokeWidth={1.75} />
                <span>{t("devtools.title")}</span>
              </button>
            )}

            <button
              onClick={() => setSettingsOpen(true)}
              className="h-9 w-9 rounded-full text-m-text-secondary hover:bg-m-surface hover:text-m-text transition-colors inline-flex items-center justify-center tap-highlight-none"
              aria-label={t("settings.title")}
            >
              <Settings size={18} strokeWidth={1.75} />
            </button>

            <button
              onClick={() => logout()}
              className="h-9 px-3 rounded-full text-[13px] font-semibold text-m-text-secondary hover:bg-m-surface hover:text-m-text transition-colors inline-flex items-center gap-2 tap-highlight-none"
              aria-label={t("sidebar.logout")}
            >
              <LogOut size={16} strokeWidth={1.75} />
              <span>{t("sidebar.logout")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Settings dialog — только тоггл для DevTools, без раскрывающейся панели */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-[480px] rounded-3xl border border-m-border bg-m-surface p-6 text-m-text">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-semibold text-m-text">
              {t("settings.title")}
            </DialogTitle>
          </DialogHeader>

          <div className="mt-4 space-y-5">
            <section>
              <p className="text-[13px] text-m-text-secondary mb-2">
                {t("settings.language")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(["ru", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => i18n.changeLanguage(lang)}
                    className={`h-11 rounded-2xl text-[14px] font-semibold transition-colors ${
                      i18n.language === lang
                        ? "bg-m-accent text-m-accent-text"
                        : "bg-m-bg text-m-text-secondary hover:bg-m-surface-hover"
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <p className="text-[13px] text-m-text-secondary mb-2">
                {t("settings.theme")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => theme === "dark" && toggle()}
                  className={`h-11 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                    theme === "light"
                      ? "bg-m-accent text-m-accent-text"
                      : "bg-m-bg text-m-text-secondary hover:bg-m-surface-hover"
                  }`}
                >
                  <Sun size={16} strokeWidth={1.75} />
                  {t("settings.light")}
                </button>
                <button
                  onClick={() => theme === "light" && toggle()}
                  className={`h-11 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                    theme === "dark"
                      ? "bg-m-accent text-m-accent-text"
                      : "bg-m-bg text-m-text-secondary hover:bg-m-surface-hover"
                  }`}
                >
                  <Moon size={16} strokeWidth={1.75} />
                  {t("settings.dark")}
                </button>
              </div>
            </section>

            <section className="pt-4 border-t border-m-border-subtle">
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
                  onClick={toggleDevTools}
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
            </section>
          </div>
        </DialogContent>
      </Dialog>

      {/* DevTools dialog — отдельный, не влияет на размер настроек */}
      <DevToolsDialog open={devToolsOpen} onOpenChange={setDevToolsOpen} />
    </>
  );
}

function DevToolsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const userId = user?.userId ?? null;
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("1000");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const devCashbacksQuery = useClientDevtoolsCashbacks(
    userId,
    CURRENT_PERIOD,
    i18n.language,
    [],
    open,
  );
  const spendMutation = useSpendInCashbackMutation(
    userId,
    CURRENT_PERIOD,
    i18n.language,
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
    try {
      await spendMutation.mutateAsync({
        cashbackId: selectedId,
        amount: amountNum,
      });
      setStatus("success");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 3000);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[400px] rounded-3xl border border-m-border bg-m-surface p-6 text-m-text">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-semibold text-m-text flex items-center gap-2">
            <Terminal
              size={16}
              strokeWidth={1.75}
              className="text-m-text-secondary"
            />
            {t("devtools.title")}
          </DialogTitle>
        </DialogHeader>

        <div className="mt-4">
          <p className="text-[13px] text-m-text-secondary mb-3">
            {t("devtools.simulateSpend")}
          </p>

          {devCashbacksQuery.isPending ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-10 rounded-xl bg-m-bg animate-pulse"
                />
              ))}
            </div>
          ) : !devCashbacksQuery.data?.length ? (
            <p className="text-[13px] text-m-text-tertiary py-4 text-center">
              {t("devtools.noCashbacks")}
            </p>
          ) : (
            <div className="space-y-2">
              <Select value={selectedId} onValueChange={setSelectedId}>
                <SelectTrigger className="w-full h-10 rounded-xl bg-m-bg border-none text-[14px] text-m-text">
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
                className="w-full h-10 rounded-xl bg-m-bg text-m-text px-3 border border-m-border outline-none focus:border-m-accent transition-colors text-[14px]"
              />

              <button
                onClick={handleSpend}
                disabled={spendMutation.isPending}
                className={`w-full h-10 rounded-xl text-[14px] font-medium transition-colors ${
                  status === "success"
                    ? "bg-m-success-subtle text-m-success"
                    : status === "error"
                      ? "bg-m-danger-subtle text-m-danger"
                      : "bg-m-accent text-m-accent-text hover:opacity-90"
                }`}
              >
                {spendMutation.isPending
                  ? t("devtools.submitting")
                  : status === "success"
                    ? t("devtools.success")
                    : status === "error"
                      ? t("devtools.error")
                      : t("devtools.simulate")}
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
