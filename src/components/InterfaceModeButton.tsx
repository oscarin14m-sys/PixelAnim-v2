import React, { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Smartphone } from 'lucide-react';
import { useDeviceMode } from '../utils/deviceContext';
import { DeviceMode } from '../utils/deviceMode';
import { useI18n } from '../utils/i18n';

interface InterfaceModeButtonProps {
  onShowToast?: (msg: string) => void;
  compact?: boolean;
}

export const InterfaceModeButton: React.FC<InterfaceModeButtonProps> = ({
  onShowToast,
  compact = false,
}) => {
  const { deviceMode, isMobileUI, setDeviceMode } = useDeviceMode();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelect = (mode: DeviceMode) => {
    setDeviceMode(mode);
    setOpen(false);
    if (onShowToast) {
      onShowToast(t(mode === 'mobile' ? 'toast.interfaceMobile' : 'toast.interfacePc'));
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('interface.label')}
        title={t('interface.title')}
        data-testid="interface-mode-btn"
        className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-bold transition whitespace-nowrap ${
          compact ? '' : 'sm:w-auto sm:px-3'
        } ${
          open
            ? 'border-[var(--studio-accent)] bg-[var(--studio-hover)] text-[var(--studio-text)]'
            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] hover:border-[var(--studio-accent)]'
        }`}
      >
        {isMobileUI ? (
          <Smartphone className="h-3.5 w-3.5 shrink-0 text-[var(--studio-accent)]" />
        ) : (
          <Monitor className="h-3.5 w-3.5 shrink-0 text-[var(--studio-accent)]" />
        )}
        <span className="truncate">{t('interface.label')}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('interface.title')}
          data-testid="interface-mode-menu"
          className={`absolute end-0 top-[calc(100%+6px)] z-50 w-64 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 shadow-2xl ${
            isMobileUI ? 'max-w-[calc(100vw-24px)]' : ''
          }`}
        >
          <div className="mb-2 border-b border-[var(--studio-border)] px-2 pb-2">
            <div className="text-xs font-bold text-[var(--studio-text)]">{t('interface.title')}</div>
            <div className="mt-0.5 text-[11px] text-[var(--studio-muted)]">
              {t('interface.subtitle')}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              role="menuitemradio"
              aria-checked={deviceMode === 'mobile'}
              data-testid="device-mode-mobile"
              onClick={() => handleSelect('mobile')}
              className={`flex w-full items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${
                deviceMode === 'mobile'
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] hover:border-[var(--studio-accent)]/60'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  deviceMode === 'mobile'
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'bg-[var(--studio-hover)] text-[var(--studio-text)]'
                }`}
              >
                <Smartphone className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[var(--studio-text)]">
                    {t('interface.mobile')}
                  </span>
                  {deviceMode === 'mobile' && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[var(--studio-accent)]/20 px-1.5 py-0.5 text-[10px] font-bold text-[var(--studio-accent)]">
                      <Check className="h-3 w-3" />
                      {t('interface.active')}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-[var(--studio-muted)]">
                  {t('interface.mobileDesc')}
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitemradio"
              aria-checked={deviceMode === 'desktop'}
              data-testid="device-mode-desktop"
              onClick={() => handleSelect('desktop')}
              className={`flex w-full items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${
                deviceMode === 'desktop'
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] hover:border-[var(--studio-accent)]/60'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  deviceMode === 'desktop'
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'bg-[var(--studio-hover)] text-[var(--studio-text)]'
                }`}
              >
                <Monitor className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[var(--studio-text)]">
                    {t('interface.pc')}
                  </span>
                  {deviceMode === 'desktop' && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[var(--studio-accent)]/20 px-1.5 py-0.5 text-[10px] font-bold text-[var(--studio-accent)]">
                      <Check className="h-3 w-3" />
                      {t('interface.active')}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-[var(--studio-muted)]">
                  {t('interface.pcDesc')}
                </div>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
