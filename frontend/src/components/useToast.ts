// Contexto y hook de toasts, separados del provider para Fast Refresh.
import { createContext, useContext } from 'react';

export const ToastCtx = createContext<(msg: string) => void>(() => {});

export const useToast = () => useContext(ToastCtx);
