import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction
}) => {
  return (
    <div className="bg-surface border border-border rounded-[1.5rem] py-12 px-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-sky text-sky-deep flex items-center justify-center mx-auto mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-text">{title}</h3>
      <p className="text-sm text-muted max-w-md mx-auto mt-1.5 leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="px-5 py-2.5 bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-5 py-2.5 bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
