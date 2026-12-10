
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  actions?: ReactNode;
  hint?: string;
}

export const EmptyState = ({
  icon,
  title,
  description,
  actions,
  hint,
}: EmptyStateProps) => {
  return (
    <div className="flex min-h-70 w-full flex-col items-center justify-center rounded-lg border border-dark-border bg-dark-panel px-5 py-8 text-center">
      <div className="mb-4 text-4xl">
        {icon}
      </div>

      <h3 className="mb-1.5 text-base font-semibold text-text-main">
        {title}
      </h3>

      <p className="mb-5 max-w-75 text-sm leading-5 text-text-muted">
        {description}
      </p>

      {actions && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {actions}
        </div>
      )}

      {hint && (
        <p className="mt-4 text-xs text-text-muted">
          {hint}
        </p>
      )}
    </div>
  );
};
