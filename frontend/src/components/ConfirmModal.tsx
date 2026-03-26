import React, { useState } from "react";
import { useTranslation } from "react-i18next";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  variant?: "danger" | "default";
  confirmDisabled?: boolean;
}

export function ConfirmModal({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  variant = "default",
  confirmDisabled = false,
}: Props) {
  const { t } = useTranslation();
  const resolvedConfirmLabel = confirmLabel ?? t("common.confirm");
  const resolvedCancelLabel = cancelLabel ?? t("common.cancel");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const resolvedConfirmDisabled = confirmDisabled || submitting;
  return (
    <div className=" fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
      <div className="relative bg-card rounded-3xl p-6 max-w-[400px] w-full mx-4">
        <h3 className="text-section-title text-t-text-primary mb-2">{title}</h3>
        {description && (
          <p className="text-body text-t-text-secondary mb-6">{description}</p>
        )}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 h-12 rounded-xl bg-t-bg-tertiary text-t-text-primary text-body font-medium hover:opacity-80 transition-opacity"
            disabled={submitting}
          >
            {resolvedCancelLabel}
          </button>
          <button
            disabled={resolvedConfirmDisabled}
            onClick={async () => {
              if (resolvedConfirmDisabled) {
                return;
              }

              try {
                setSubmitting(true);
                await onConfirm();
                onClose();
              } finally {
                setSubmitting(false);
              }
            }}
            className={`flex-1 h-12 rounded-xl text-body font-medium transition-opacity ${
              variant === "danger"
                ? "bg-t-danger text-destructive-foreground"
                : "bg-t-yellow text-t-yellow-text"
            } ${resolvedConfirmDisabled ? "opacity-60 cursor-not-allowed" : "hover:opacity-90"}`}
          >
            {resolvedConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
