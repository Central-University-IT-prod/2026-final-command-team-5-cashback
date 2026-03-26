import React from 'react';

interface Props {
  children: React.ReactNode;
  className?: string;
}

export function MetricCard({ children, className = '' }: Props) {
  return (
    <div className={`bg-card border border-t-border-primary rounded-2xl p-4 ${className}`}>
      {children}
    </div>
  );
}

interface MetricProps {
  label: string;
  value: string | number;
  valueColor?: string;
}

export function MetricCardSimple({ label, value, valueColor = 'text-t-text-primary' }: MetricProps) {
  return (
    <MetricCard>
      <p className="text-caption text-t-text-secondary mb-1">{label}</p>
      <p className={`text-big-number tabular-nums ${valueColor}`}>{value}</p>
    </MetricCard>
  );
}
