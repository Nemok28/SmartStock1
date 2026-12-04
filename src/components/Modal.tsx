import React, { useEffect } from 'react';
import { MaterialIcon } from './MaterialIcon.tsx';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, subtitle, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-md sm:p-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-lg sm:p-xl flex flex-col gap-md sm:gap-lg max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-md pb-md border-b border-light-surface-container">
          <div>
            <h2 id="modal-title" className="font-headline text-title-lg text-light-on-surface">
              {title}
            </h2>
            {subtitle && (
              <p className="font-body text-body-md text-light-on-surface-variant mt-xs">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-light-surface-container hover:bg-light-surface-container-high flex items-center justify-center text-light-on-surface transition-colors"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
