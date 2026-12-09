import { useEffect, useState, useCallback, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, XCircle, AlertTriangle, Info, X, Copy, Check } from 'lucide-react';
import type { Toast, ToastDiagnosticMeta, ToastType } from '../../types';
import type { LucideIcon } from 'lucide-react';

const icons: Record<ToastType, LucideIcon> = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const iconClass: Record<ToastType, string> = {
  success: 'nv-snackbar__icon--success',
  error: 'nv-snackbar__icon--error',
  warning: 'nv-snackbar__icon--warning',
  info: 'nv-snackbar__icon--info',
};

const MAX_TOASTS = 3;
const DEFAULT_DURATION_MS = 2500;
const ERROR_DURATION_MS = 6000;
const ERROR_DIAGNOSTIC_DURATION_MS = 10000;

interface ToastItemProps {
  toast: Toast;
  onDismiss: (id: number) => void;
}

function restartProgressBar(el: HTMLDivElement | null) {
  if (!el) return;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

function buildDiagnosticSnippet(toast: Toast): string {
  const meta = toast.meta;
  const timestamp = new Date(toast.revision || Date.now()).toLocaleString('vi-VN');
  return [
    `Mã tra cứu: ${meta?.traceId ?? '—'}`,
    `Mã lỗi: ${meta?.errorCode ?? '—'}`,
    `Đường dẫn: ${meta?.path ?? '—'}`,
    `Thời gian: ${timestamp}`,
    `Nội dung: ${toast.message}`,
  ].join('\n');
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const [exiting, setExiting] = useState(false);
  const [entered, setEntered] = useState(false);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitingRef = useRef(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const Icon = icons[toast.type] || icons.info;

  const hasDiagnostics = toast.type === 'error' && Boolean(toast.meta?.traceId || toast.meta?.errorCode);
  const duration =
    toast.duration
    || (hasDiagnostics
      ? ERROR_DIAGNOSTIC_DURATION_MS
      : toast.type === 'error'
        ? ERROR_DURATION_MS
        : DEFAULT_DURATION_MS);

  const remainingRef = useRef<number>(duration);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  const dismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    exitTimerRef.current = setTimeout(() => onDismiss(toast.id), 180);
  }, [onDismiss, toast.id]);

  useEffect(() => {
    remainingRef.current = duration;
    setCopied(false);
  }, [toast.revision, duration]);

  useEffect(() => {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    dismissTimerRef.current = null;

    if (paused || exiting) return;

    startedAtRef.current = Date.now();
    dismissTimerRef.current = setTimeout(dismiss, remainingRef.current);

    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      if (startedAtRef.current > 0) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = 0;
      }
    };
  }, [toast.revision, duration, paused, exiting, dismiss]);

  useEffect(() => {
    restartProgressBar(progressRef.current);
  }, [toast.revision]);

  const handleCopyDiagnostic = async () => {
    try {
      await navigator.clipboard?.writeText(buildDiagnosticSnippet(toast));
      setCopied(true);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore clipboard failures in restricted environments */
    }
  };

  const snackbarCls = [
    'nv-snackbar',
    exiting ? 'nv-snackbar--out' : entered ? 'nv-snackbar--in' : '',
    hasDiagnostics ? 'nv-snackbar--diagnostic' : '',
    paused ? 'nv-snackbar--paused' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={snackbarCls}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <Icon size={18} className={`nv-snackbar__icon ${iconClass[toast.type] ?? iconClass.info}`} />
      <div className="nv-snackbar__content">
        {toast.title && <p className="nv-snackbar__title">{toast.title}</p>}
        <p className="nv-snackbar__message">{toast.message}</p>
        {hasDiagnostics && (
          <div className="nv-snackbar__diag">
            <div className="nv-snackbar__diag-info">
              <div className="nv-snackbar__diag-badges">
                {toast.meta?.traceId && (
                  <span className="nv-snackbar__trace">
                    Mã tra cứu: <code className="nv-snackbar__trace-code">{toast.meta.traceId}</code>
                  </span>
                )}
                {toast.meta?.errorCode && (
                  <code className="nv-snackbar__error-code">{toast.meta.errorCode}</code>
                )}
              </div>
              {toast.meta?.hint && <p className="nv-snackbar__hint">{toast.meta.hint}</p>}
            </div>
            <button
              type="button"
              className="nv-snackbar__copy"
              onClick={() => void handleCopyDiagnostic()}
            >
              {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
              <span>{copied ? 'Đã copy' : 'Copy gửi Admin'}</span>
            </button>
          </div>
        )}
      </div>
      <button
        type="button"
        className="nv-snackbar__close"
        aria-label="Đóng thông báo"
        onClick={dismiss}
      >
        <X size={16} />
      </button>
      <div
        ref={progressRef}
        className={`nv-snackbar__progress nv-snackbar__progress--${toast.type}`}
        style={{ '--toast-duration': `${duration}ms` } as CSSProperties}
      />
    </div>
  );
}

let activeToasts: Toast[] = [];
let nextToastId = 1;
const toastListeners = new Set<() => void>();

function emitToasts() {
  toastListeners.forEach(listener => listener());
}

function subscribeToasts(listener: () => void) {
  toastListeners.add(listener);
  return () => toastListeners.delete(listener);
}

function getToastsSnapshot() {
  return activeToasts;
}

// eslint-disable-next-line react-refresh/only-export-components
export function clearToasts(): void {
  activeToasts = [];
  emitToasts();
}

// eslint-disable-next-line react-refresh/only-export-components
export function showToast(
  type: ToastType,
  message: string,
  title = '',
  duration?: number,
  meta?: ToastDiagnosticMeta,
): void {
  const hasDiagnosticMeta = type === 'error' && Boolean(meta?.traceId || meta?.errorCode);
  const resolvedDuration =
    duration
    ?? (hasDiagnosticMeta
      ? ERROR_DIAGNOSTIC_DURATION_MS
      : type === 'error'
        ? ERROR_DURATION_MS
        : DEFAULT_DURATION_MS);

  const existingIndex = activeToasts.findIndex(
    t => t.type === type && t.title === title && t.message === message,
  );
  if (existingIndex !== -1) {
    const existing = activeToasts[existingIndex];
    const updated: Toast = {
      ...existing,
      duration: resolvedDuration,
      revision: Math.max(Date.now(), existing.revision + 1),
      ...(meta ? { meta } : {}),
    };
    activeToasts = [
      ...activeToasts.slice(0, existingIndex),
      ...activeToasts.slice(existingIndex + 1),
      updated,
    ];
    emitToasts();
    return;
  }

  const toast: Toast = {
    id: nextToastId++,
    type,
    message,
    title,
    duration: resolvedDuration,
    revision: Date.now(),
    ...(meta ? { meta } : {}),
  };

  activeToasts = [...activeToasts, toast].slice(-MAX_TOASTS);
  emitToasts();
}

export default function ToastContainer() {
  const toasts = useSyncExternalStore(subscribeToasts, getToastsSnapshot, getToastsSnapshot);

  const handleDismiss = useCallback((id: number) => {
    activeToasts = activeToasts.filter(t => t.id !== id);
    emitToasts();
  }, []);

  if (toasts.length === 0) return null;

  return createPortal(
    <div className="nv-snackbar-stack">
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={handleDismiss} />
      ))}
    </div>,
    document.body,
  );
}
