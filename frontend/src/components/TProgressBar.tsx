import React from 'react';

interface Props {
  value: number; // 0-100
  variant?: 'yellow' | 'success' | 'warning' | 'danger' | 'auto';
  className?: string;
}

export function TProgressBar({ value, variant = 'auto', className = '' }: Props) {
  let color = 'bg-t-yellow';
  if (variant === 'auto') {
    if (value >= 80) color = 'bg-t-danger';
    else if (value >= 50) color = 'bg-t-warning';
    else color = 'bg-t-yellow';
  } else if (variant === 'success') color = 'bg-t-success';
  else if (variant === 'warning') color = 'bg-t-warning';
  else if (variant === 'danger') color = 'bg-t-danger';

  return (
    <div className={`w-full h-1.5 bg-t-bg-tertiary rounded-full overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
