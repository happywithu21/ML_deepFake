import React, { useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { ToastContext } from '../../context/toastContext';

interface Toast {
  id: string;
  type: 'success' | 'warning' | 'info' | 'error';
  message: string;
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'warning' | 'info' | 'error' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Notification Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-3.5 rounded-md border shadow-[0_10px_30px_rgba(20,21,19,0.18)] flex items-center justify-between gap-3 text-xs font-mono animate-fade-in ${
              toast.type === 'success'
                ? 'bg-[#141513] border-[#D4FA37] text-white'
                : toast.type === 'error' || toast.type === 'warning'
                ? 'bg-[#FEE2E2] border-[#DC2626] text-[#991B1B]'
                : 'bg-white border-[#141513] text-[#141513]'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#D4FA37] shrink-0" />
              ) : toast.type === 'error' || toast.type === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-[#141513] shrink-0" />
              )}
              <span className="leading-snug">{toast.message}</span>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="opacity-70 hover:opacity-100 p-1 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
