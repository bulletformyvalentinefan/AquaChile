// Toast simple con contexto, sin librerías.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState('');
  const [visible, setVisible] = useState(false);
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timeout.current), []);
  const show = useCallback((m: string) => {
    setMsg(m);
    setVisible(true);
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setVisible(false), 2400);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div
        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[99] bg-ink text-paper px-6 py-3 rounded-[10px] font-medium text-sm transition max-w-[90vw] ${
          visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        {msg}
      </div>
    </ToastCtx.Provider>
  );
}
