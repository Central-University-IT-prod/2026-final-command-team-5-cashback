import React from "react";

interface Props {
  emoji?: string;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ emoji, icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon ? (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-t-bg-secondary text-t-text-secondary">
          {icon}
        </div>
      ) : (
        <span className="text-5xl mb-4">{emoji}</span>
      )}
      <h3 className="text-card-title text-t-text-primary mb-2">{title}</h3>
      {description && <p className="text-caption text-t-text-secondary mb-4">{description}</p>}
      {action}
    </div>
  );
}
