import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';

const ConfirmContext = createContext(null);

const variantStyles = {
  danger: {
    iconWrap: 'bg-rose-50 border-rose-100 text-rose-600',
    button: 'bg-rose-600 hover:bg-rose-700 text-white',
    Icon: AlertTriangle
  },
  warning: {
    iconWrap: 'bg-amber-50 border-amber-100 text-amber-700',
    button: 'bg-amber-600 hover:bg-amber-700 text-white',
    Icon: AlertCircle
  },
  default: {
    iconWrap: 'bg-neutral-100 border-neutral-200 text-ink',
    button: 'bg-ink hover:bg-ink-soft text-white',
    Icon: Info
  }
};

function ConfirmModal({
  title,
  description,
  details,
  confirmLabel,
  cancelLabel,
  variant,
  loading,
  onConfirm,
  onCancel
}) {
  const styles = variantStyles[variant] || variantStyles.danger;
  const Icon = styles.Icon;

  return (
    <div
      className="fixed inset-0 bg-ink/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center z-[80] p-0 sm:p-4"
      onClick={() => {
        if (!loading) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-elevated max-w-md w-full border border-neutral-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${styles.iconWrap}`}
            >
              <Icon className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 id="confirm-dialog-title" className="text-lg font-bold text-ink tracking-tight">
                {title}
              </h3>
              {description ? (
                <p className="text-sm text-ink-muted mt-1.5 text-pretty">{description}</p>
              ) : null}
              {details ? (
                <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-sm space-y-1.5">
                  {details}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 mt-6">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="min-h-[44px] px-4 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-ink hover:bg-neutral-50 disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 ${styles.button}`}
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Please wait…
                </>
              ) : (
                confirmLabel
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolveRef = useRef(null);

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setState({
        title: options.title || 'Are you sure?',
        description: options.description || '',
        details: options.details || null,
        confirmLabel: options.confirmLabel || 'Confirm',
        cancelLabel: options.cancelLabel || 'Cancel',
        variant: options.variant || 'danger',
        loading: false
      });
    });
  }, []);

  const finish = useCallback((result) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setState(null);
    resolve?.(result);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state &&
        createPortal(
          <ConfirmModal
            {...state}
            onCancel={() => finish(false)}
            onConfirm={() => finish(true)}
          />,
          document.body
        )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) {
    throw new Error('useConfirm must be used within ConfirmProvider');
  }
  return confirm;
}
