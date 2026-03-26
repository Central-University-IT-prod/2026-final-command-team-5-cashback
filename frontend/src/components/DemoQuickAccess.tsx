import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

type DemoRole = "client" | "admin";

export interface DemoAccount {
  id: string;
  role: DemoRole;
  label: string;
  email: string;
  password: string;
  partyRk?: number;
}

export interface DemoNavigationState {
  demoAccount?: DemoAccount;
}

interface DemoQuickAccessProps {
  primaryRole: DemoRole;
}

const ADMIN_PASSWORD = "AdminPass123!";
const USER_PASSWORD = "UserPass123!";

export const DEMO_ACCOUNTS: Record<DemoRole, DemoAccount[]> = {
  admin: Array.from({ length: 10 }, (_, index) => ({
    id: `admin-${index + 1}`,
    role: "admin",
    label: `Admin ${index + 1}`,
    email: `admin${index + 1}@cashback.local`,
    password: ADMIN_PASSWORD,
  })),
  client: [
    { id: "user-1", role: "client", label: "User 1", email: "user1@cashback.local", password: USER_PASSWORD, partyRk: 46018 },
    { id: "user-2", role: "client", label: "User 2", email: "user2@cashback.local", password: USER_PASSWORD, partyRk: 95514 },
    { id: "user-3", role: "client", label: "User 3", email: "user3@cashback.local", password: USER_PASSWORD, partyRk: 137499 },
    { id: "user-4", role: "client", label: "User 4", email: "user4@cashback.local", password: USER_PASSWORD, partyRk: 135968 },
    { id: "user-5", role: "client", label: "User 5", email: "user5@cashback.local", password: USER_PASSWORD, partyRk: 96180 },
    { id: "user-6", role: "client", label: "User 6", email: "user6@cashback.local", password: USER_PASSWORD, partyRk: 77784 },
    { id: "user-7", role: "client", label: "User 7", email: "user7@cashback.local", password: USER_PASSWORD, partyRk: 86741 },
    { id: "user-8", role: "client", label: "User 8", email: "user8@cashback.local", password: USER_PASSWORD, partyRk: 35342 },
    { id: "user-9", role: "client", label: "User 9", email: "user9@cashback.local", password: USER_PASSWORD, partyRk: 22982 },
    { id: "user-10", role: "client", label: "User 10", email: "user10@cashback.local", password: USER_PASSWORD, partyRk: 126014 },
  ],
};

const LOGIN_ROUTES: Record<DemoRole, string> = {
  client: "/login",
  admin: "/admin/login",
};

export const DEFAULT_DEMO_ACCOUNT: Record<DemoRole, DemoAccount> = {
  client: DEMO_ACCOUNTS.client[0],
  admin: DEMO_ACCOUNTS.admin[0],
};

export default function DemoQuickAccess({
  primaryRole,
}: DemoQuickAccessProps) {
  const [open, setOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<DemoRole>(primaryRole);
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleUse = (account: DemoAccount) => {
    navigate(LOGIN_ROUTES[account.role], {
      state: { demoAccount: account } satisfies DemoNavigationState,
    });
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="mx-auto inline-flex items-center gap-2 rounded-full border border-t-border-primary bg-card/80 px-4 py-2 text-caption font-medium text-t-text-secondary transition-colors hover:text-t-text-primary"
      >
        <Sparkles size={15} strokeWidth={1.5} className="text-t-yellow" />
        <span>{t("demoAccess.trigger")}</span>
        <ChevronDown
          size={15}
          strokeWidth={1.5}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="mt-4 overflow-hidden rounded-[28px] border border-t-border-primary bg-card text-left shadow-[0_20px_70px_rgba(15,23,42,0.08)]"
          >
            <div className="border-b border-t-border-primary bg-gradient-to-br from-t-bg-secondary via-card to-card px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-t-yellow">
                    {t("demoAccess.badge")}
                  </p>
                  <h3 className="mt-1 text-body font-semibold text-t-text-primary">
                    {t("demoAccess.title")}
                  </h3>
                  <p className="mt-1 text-caption text-t-text-secondary">
                    {t("demoAccess.subtitle")}
                  </p>
                </div>
                <div className="rounded-2xl border border-t-border-primary bg-background/70 px-3 py-2 text-right">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-t-text-tertiary">
                    {t("demoAccess.accountsLabel")}
                  </p>
                  <p className="text-body font-semibold text-t-text-primary">20</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-background/70 p-1">
                {(["client", "admin"] as const).map((role) => {
                  const isActive = activeRole === role;
                  const Icon = role === "admin" ? Shield : User;

                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setActiveRole(role)}
                      className={`flex items-center justify-between rounded-[14px] px-3 py-2 text-left transition-colors ${
                        isActive
                          ? "bg-card text-t-text-primary shadow-sm"
                          : "text-t-text-secondary hover:text-t-text-primary"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            role === "admin"
                              ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          <Icon size={15} strokeWidth={1.8} />
                        </span>
                        <span>
                          <span className="block text-caption font-medium">
                            {t(`demoAccess.${role}`)}
                          </span>
                          <span className="block text-[11px] text-t-text-tertiary">
                            {t("demoAccess.accountCount", {
                              count: DEMO_ACCOUNTS[role].length,
                            })}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-2 p-3 sm:grid-cols-2">
              {DEMO_ACCOUNTS[activeRole].map((account, index) => {
                const Icon = account.role === "admin" ? Shield : User;

                return (
                  <motion.div
                    key={account.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14, delay: index * 0.02 }}
                    className="rounded-2xl border border-t-border-primary bg-background/80 p-3"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                          account.role === "admin"
                            ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        <Icon size={18} strokeWidth={1.7} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-caption font-semibold text-t-text-primary">
                            {account.label}
                          </p>
                          <span className="rounded-full border border-t-border-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-t-text-tertiary">
                            {t(`demoAccess.${account.role}`)}
                          </span>
                        </div>
                        <p className="mt-1 break-all text-[12px] text-t-text-secondary">
                          {account.email}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUse(account)}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-t-yellow px-3 py-2 text-[12px] font-semibold text-t-yellow-text transition-colors hover:bg-t-yellow-hover"
                    >
                      <span>{t("demoAccess.useIdentity")}</span>
                      <ArrowRight size={13} strokeWidth={2} />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
