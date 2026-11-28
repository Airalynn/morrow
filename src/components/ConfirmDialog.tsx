import React, { useEffect } from 'react';

interface ConfirmDialogProps {
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  message,
  confirmLabel = 'Confirm',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#3d2b28]/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#fffdf7] border border-[#f4a9b8] p-5 shadow-xl text-[#4a3a36]"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-semibold leading-relaxed mb-4">{message}</p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-1.5 rounded-full border border-[#f6cfd6] text-xs font-bold text-[#4a3a36] hover:bg-[#fff0f3] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-1.5 rounded-full text-xs font-bold text-white transition-colors cursor-pointer ${
              danger
                ? 'bg-[#c47b72] hover:bg-[#b2675e]'
                : 'bg-[#7e9a68] hover:bg-[#6c8657]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
