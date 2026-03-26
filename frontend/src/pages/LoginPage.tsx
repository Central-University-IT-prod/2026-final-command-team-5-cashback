import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";

export default function LoginPage() {
  const [tab, setTab] = useState<"client" | "admin">("client");
  const [clientId, setClientId] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { loginAsClient, loginAsAdmin } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleClientLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseInt(clientId, 10);
    if (!id || id < 1 || id > 10) {
      setError(t('login.clientIdError'));
      return;
    }
    loginAsClient(id);
    navigate("/client");
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginAsAdmin(login, password)) {
      navigate("/admin");
    } else {
      setError(t('login.invalidCredentials'));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-transparent p-4">
      <div className="w-full max-w-[400px]">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <img src="/icon.png" alt="PieBack" className="w-16 h-16 rounded-full object-cover" />
        </div>

        <div className="bg-card border border-t-border-primary rounded-2xl p-6">
          {/* Tabs */}
          <div className="flex gap-1 bg-t-bg-tertiary rounded-xl p-1 mb-6">
            <button
              onClick={() => {
                setTab("client");
                setError("");
              }}
              className={`flex-1 py-2.5 rounded-lg text-body font-medium transition-all duration-200 ${
                tab === "client"
                  ? "bg-card text-t-text-primary shadow-sm"
                  : "text-t-text-secondary"
              }`}
            >
              {t('login.clientTab')}
            </button>
            <button
              onClick={() => {
                setTab("admin");
                setError("");
              }}
              className={`flex-1 py-2.5 rounded-lg text-body font-medium transition-all duration-200 ${
                tab === "admin"
                  ? "bg-card text-t-text-primary shadow-sm"
                  : "text-t-text-secondary"
              }`}
            >
              {t('login.adminTab')}
            </button>
          </div>

          {tab === "client" ? (
            <form onSubmit={handleClientLogin} className="space-y-4">
              <div>
                <label className="text-caption text-t-text-secondary mb-1.5 block">
                  {t('login.clientIdLabel')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={clientId}
                  onChange={(e) => {
                    setClientId(e.target.value);
                    setError("");
                  }}
                  placeholder={t('login.clientIdPlaceholder')}
                  className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none transition-colors"
                />
              </div>
              {error && <p className="text-caption text-t-danger">{error}</p>}
              <button
                type="submit"
                className="w-full h-12 bg-t-yellow text-t-yellow-text rounded-xl text-body font-medium hover:bg-t-yellow-hover transition-colors"
              >
                {t('login.signIn')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="text-caption text-t-text-secondary mb-1.5 block">
                  {t('login.usernameLabel')}
                </label>
                <input
                  type="text"
                  value={login}
                  onChange={(e) => {
                    setLogin(e.target.value);
                    setError("");
                  }}
                  placeholder={t('login.usernamePlaceholder')}
                  className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="text-caption text-t-text-secondary mb-1.5 block">
                  {t('login.passwordLabel')}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  placeholder={t('login.passwordPlaceholder')}
                  className="w-full h-12 px-4 bg-t-bg-secondary border border-t-border-primary rounded-xl text-body text-t-text-primary placeholder:text-t-text-tertiary focus:border-t-yellow focus:outline-none transition-colors"
                />
              </div>
              {error && <p className="text-caption text-t-danger">{error}</p>}
              <button
                type="submit"
                className="w-full h-12 bg-t-yellow text-t-yellow-text rounded-xl text-body font-medium hover:bg-t-yellow-hover transition-colors"
              >
                {t('login.signIn')}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-caption text-t-text-tertiary mt-4">
          {tab === "admin"
            ? t('login.adminHint')
            : t('login.clientHint')}
        </p>
      </div>
    </div>
  );
}
