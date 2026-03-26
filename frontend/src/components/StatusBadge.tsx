import React from 'react';
import type { CategoryStatus } from '@/api/types';
import { useTranslation } from 'react-i18next';

interface Props {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label }: Props) {
  const { t } = useTranslation();

  const statusConfig: Record<string, { label: string; className: string }> = {
    active: { label: t('status.active'), className: 'bg-badge-green-bg text-badge-green-text' },
    paused: { label: t('status.paused'), className: 'bg-badge-yellow-bg text-badge-yellow-text' },
    exhausted: { label: t('status.exhausted'), className: 'bg-badge-red-bg text-badge-red-text' },
    draft: { label: t('status.draft'), className: 'bg-badge-gray-bg text-badge-gray-text' },
    archived: { label: t('status.archived'), className: 'bg-badge-gray-bg text-badge-gray-text' },
    partner: { label: t('status.partner'), className: 'bg-badge-blue-bg text-badge-blue-text' },
    upcoming: { label: t('status.upcoming'), className: 'bg-badge-gray-bg text-badge-gray-text' },
    closed: { label: t('status.closed'), className: 'bg-badge-gray-bg text-badge-gray-text' },
    'no-purchases': { label: t('status.noPurchases'), className: 'bg-badge-gray-bg text-badge-gray-text' },
  };

  const config = statusConfig[status] ?? statusConfig.draft;
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-lg text-caption font-medium ${config.className}`}>
      {label ?? config.label}
    </span>
  );
}
