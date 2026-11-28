import React, { useEffect, useState } from 'react';
import { RotateCcw, Trash2, X } from 'lucide-react';
import { UserSettings } from '../types';

interface SettingsModalProps {
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  onResetLayout: () => void;
  onEraseAll: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetLayout,
  onEraseAll,
  onClose,
  onToast,
}) => {
  const [name, setName] = useState(settings.name);
  const [dg, setDg] = useState(String(settings.dg));
  const [wg, setWg] = useState(String(settings.wg));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const dNum = Number(dg);
    const wNum = Number(wg);
    if (!Number.isFinite(dNum) || dNum <= 0 || !Number.isFinite(wNum) || wNum <= 0) {
      onToast('Study goals must be greater than 0');
      return;
    }
    onUpdateSettings({
      name: name.trim(),
      dg: Math.round(dNum),
      wg: Math.round(wNum),
    });
    onToast('Settings saved');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#783246]/35 backdrop-blur-[5px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-[24px] border border-[#e6dcc0] bg-[#fffcf4] p-6 shadow-2xl text-[#4a3a36]"
      >
        <div className="flex items-center justify-between mb-4">
          <h1 className="font-script text-[2.1rem] leading-none text-[#6f8a56] m-0">
            Settings
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-full bg-[#fff3ea] hover:bg-[#ffe1e7] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[#8c746c] mb-1">
              Your name (optional)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aira"
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#9db38a]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#8c746c] mb-1">
                Daily goal (mins)
              </label>
              <input
                type="number"
                min={1}
                value={dg}
                onChange={(e) => setDg(e.target.value)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-[#9db38a]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#8c746c] mb-1">
                Weekly goal (mins)
              </label>
              <input
                type="number"
                min={1}
                value={wg}
                onChange={(e) => setWg(e.target.value)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-[#9db38a]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#7e9a68] hover:bg-[#6d8858] text-white text-xs font-extrabold cursor-pointer"
            >
              Save settings
            </button>
          </div>
        </form>

        <div className="mt-5 pt-4 border-t border-[#f3e3d4] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onResetLayout();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset widget layout
          </button>

          <button
            type="button"
            onClick={onEraseAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#fde0e6] hover:bg-[#f9cbd5] text-[#b8415f] text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Erase all data
          </button>
        </div>
      </div>
    </div>
  );
};
