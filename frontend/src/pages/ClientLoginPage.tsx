import React, { useState, useRef, useCallback, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import { Languages, Sun, Moon } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { useWebHaptics } from "web-haptics/react";
import { createApiError, getErrorMessage } from "@/utils/apiError";
import DemoQuickAccess, {
  DEFAULT_DEMO_ACCOUNT,
  type DemoNavigationState,
} from "@/components/DemoQuickAccess";

export default function ClientLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [glowing, setGlowing] = useState<"email" | "password" | null>(null);
  const demoAutoSubmit = useRef(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const { theme, toggle } = useTheme();
  const haptic = useWebHaptics();
  const fillTimers = useRef<ReturnType<typeof setInterval>[]>([]);
  const resetFilledCredentials = useCallback(() => {
    fillTimers.current.forEach(clearInterval);
    fillTimers.current = [];
    setEmail("");
    setPassword("");
    setError(null);
    setGlowing(null);
  }, []);

  useEffect(() => {
    return () => resetFilledCredentials();
  }, [resetFilledCredentials]);

  const submitLogin = useCallback(
    async (credentials?: { email: string; password: string }) => {
      const nextEmail = credentials?.email ?? email;
      const nextPassword = credentials?.password ?? password;
      if (!nextEmail || !nextPassword || loading) {
        return;
      }

      setError(null);
      setLoading(true);
      try {
        const role = await login(nextEmail, nextPassword);
        if (role === "admin") {
          setError(createApiError("clientLogin.wrongRole"));
          return;
        }
        navigate("/client");
        haptic.trigger("success");
      } catch (err: unknown) {
        setError(err ?? createApiError("clientLogin.loginError"));
        haptic.trigger("error");
      } finally {
        setLoading(false);
      }
    },
    [email, password, haptic, loading, login, navigate],
  );

  const fillWithTypewriter = useCallback(
    (targetEmail: string, targetPassword: string, onDone?: () => void) => {
      resetFilledCredentials();

      let ei = 0;
      const emailTimer = setInterval(() => {
        ei++;
        setEmail(targetEmail.slice(0, ei));
        if (ei >= targetEmail.length) {
          clearInterval(emailTimer);
          setGlowing("email");
          setTimeout(() => setGlowing(null), 600);

          let pi = 0;
          const passTimer = setInterval(() => {
            pi++;
            setPassword(targetPassword.slice(0, pi));
            if (pi >= targetPassword.length) {
              clearInterval(passTimer);
              setGlowing("password");
              setTimeout(() => setGlowing(null), 600);
              window.setTimeout(() => onDone?.(), 120);
            }
          }, 40);
          fillTimers.current.push(passTimer);
        }
      }, 40);
      fillTimers.current.push(emailTimer);
    },
    [resetFilledCredentials],
  );
  const startFillAfterScroll = useCallback(
    (targetEmail: string, targetPassword: string, onDone?: () => void) => {
      resetFilledCredentials();
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => {
        fillWithTypewriter(targetEmail, targetPassword, onDone);
      }, 350);
    },
    [fillWithTypewriter, resetFilledCredentials],
  );
  useEffect(() => {
    const state = location.state as DemoNavigationState | null;
    if (state?.demoAccount?.role === "client") {
      const account = state.demoAccount ?? DEFAULT_DEMO_ACCOUNT.client;
      demoAutoSubmit.current = true;
      startFillAfterScroll(account.email, account.password, () => {
        if (!demoAutoSubmit.current) {
          return;
        }
        demoAutoSubmit.current = false;
        void submitLogin({ email: account.email, password: account.password });
      });
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate, startFillAfterScroll, submitLogin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    demoAutoSubmit.current = false;
    await submitLogin();
  };
  const errorMessage = error
    ? getErrorMessage(error, t, "clientLogin.loginError")
    : "";

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-transparent p-4">
      <div className="fixed top-4 right-4 flex items-center gap-2">
        <button
          onClick={() => { toggle(); haptic.trigger("light"); }}
          className="flex items-center justify-center w-9 h-9 rounded-lg bg-card border border-t-border-primary text-t-text-secondary hover:bg-t-bg-secondary"
        >
          {theme === "dark" ? <Sun size={15} strokeWidth={1.5} /> : <Moon size={15} strokeWidth={1.5} />}
        </button>
        <button
          onClick={() => {
            i18n.changeLanguage(i18n.language === "ru" ? "en" : "ru");
            haptic.trigger("light");
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-t-border-primary text-caption text-t-text-secondary hover:bg-t-bg-secondary"
        >
          <Languages size={15} strokeWidth={1.5} />
          <span>{i18n.language === "ru" ? "EN" : "RU"}</span>
        </button>
      </div>
      <div className="w-full max-w-[540px]">
        <div className="flex justify-center mb-8">
          <img src="/icon.png" alt="PieBack" className="w-16 h-16 rounded-full object-cover" />
        </div>

        <div className="bg-card border border-t-border-primary rounded-2xl p-6">
          <h1 className="text-section-title font-semibold text-t-text-primary mb-1">
            {t("clientLogin.signinTitle")}
          </h1>
          <p className="text-caption text-t-text-secondary mb-6">
            {t("clientLogin.signinSubtitle")}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-caption text-t-text-secondary mb-1.5 block">
                {t("clientLogin.emailLabel")}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  demoAutoSubmit.current = false;
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder={t("clientLogin.emailPlaceholder")}
                autoComplete="email"
                className={`mobile-form-input w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none transition-colors ${glowing === "email" ? "input-glow" : ""}`}
              />
            </div>

            <div>
              <label className="text-caption text-t-text-secondary mb-1.5 block">
                {t("clientLogin.passwordLabel")}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  demoAutoSubmit.current = false;
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder={t("clientLogin.passwordPlaceholder")}
                autoComplete="current-password"
                className={`mobile-form-input w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none transition-colors ${glowing === "password" ? "input-glow" : ""}`}
              />
            </div>

            <div className="min-h-[20px]">
              {errorMessage && (
                <p className="text-caption text-t-danger">{errorMessage}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-t-yellow text-t-yellow-text rounded-xl text-body font-medium hover:bg-t-yellow-hover transition-colors disabled:opacity-100 disabled:cursor-not-allowed"
            >
              <span className="inline-flex items-center justify-center gap-2">
                <span>{t("clientLogin.signIn")}</span>
                <span className={loading ? "opacity-100" : "opacity-0"}>
                  <span className="h-4 w-4 rounded-full border-2 border-t-transparent border-t-yellow-text animate-spin block" />
                </span>
              </span>
            </button>
          </form>
        </div>

        <div className="mt-4 text-center space-y-2">
          <DemoQuickAccess primaryRole="client" />
          <p className="text-caption text-t-text-secondary">
            {t("clientLogin.adminPrompt")}{" "}
            <Link
              to="/admin/login"
              className="text-t-yellow-strong hover:underline font-medium"
            >
              {t("clientLogin.signInAsAdmin")}
            </Link>
            <span className="block text-caption text-t-warning mt-1">
              {t("clientLogin.adminDevOnly")}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
