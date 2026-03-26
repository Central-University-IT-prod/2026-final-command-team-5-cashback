import React from "react";

type Props = {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
};

export function ClientStateBanner({ title, description, icon, action, className }: Props) {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-2xl border border-m-border-subtle bg-m-surface px-4 py-3 ${className ?? ""}`}
    >
      {icon ? (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-m-border-subtle text-m-text-secondary">
          {icon}
        </div>
      ) : null}
      <div className="min-w-[180px] flex-1">
        <p className="text-[14px] font-semibold text-m-text">{title}</p>
        {description ? (
          <p className="text-[12px] text-m-text-secondary">{description}</p>
        ) : null}
      </div>
      {action ? <div className="ml-auto">{action}</div> : null}
    </div>
  );
}

export function ClientStateCard({ title, description, icon, action, className }: Props) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-m-border-subtle bg-m-surface px-6 py-10 text-center ${className ?? ""}`}
    >
      {icon ? (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-m-border-subtle text-m-text-secondary">
          {icon}
        </div>
      ) : null}
      <h3 className="text-[16px] font-semibold text-m-text">{title}</h3>
      {description ? (
        <p className="mt-2 text-[13px] text-m-text-secondary max-w-[360px]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
