import { createContext, useContext } from 'react';

export interface ToastContextType {
  showToast: (message: string, type?: 'success' | 'warning' | 'info' | 'error') => void;
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined);

/** Hook to trigger transient status toasts from anywhere inside ToastProvider. */
export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
