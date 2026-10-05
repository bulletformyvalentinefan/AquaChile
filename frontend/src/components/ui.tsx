// Componentes UI reutilizables con props tipadas (IE2.1.2).
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { avatarColor, iniciales } from '../lib/ui';

// --- Button ---
type BtnVariant = 'solid' | 'ghost';
export function Button({
  variant = 'solid',
  sm = false,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; sm?: boolean }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap transition disabled:opacity-40 disabled:cursor-not-allowed h-10 px-5 text-[13px]';
  const styles =
    variant === 'solid'
      ? 'bg-ink text-paper hover:bg-[#383633] active:scale-[.98]'
      : 'bg-paper text-ink border-[1.5px] border-ink hover:bg-[#f5f5f5]';
  return <button className={`${base} ${sm ? 'h-8 px-3 text-[11px]' : ''} ${styles} ${className}`} {...rest} />;
}

// --- Card ---
export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`bg-paper border border-line rounded-xl p-5 ${className}`}>{children}</div>;
}

// --- Chip ---
export function Chip({ solid = false, children, className = '' }: { solid?: boolean; children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full h-8 px-3.5 text-xs font-medium border whitespace-nowrap ${
        solid ? 'bg-ink text-paper border-ink' : 'bg-paper text-muted border-line'
      } ${className}`}
    >
      {children}
    </span>
  );
}

// --- Avatar ---
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-paper font-semibold flex-shrink-0"
      style={{ width: size, height: size, background: avatarColor(name), fontSize: size * 0.34 }}
      title={name}
    >
      {iniciales(name)}
    </span>
  );
}

// --- Alert ---
export function Alert({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'err'; children: ReactNode }) {
  const map = {
    info: 'bg-surface',
    warn: 'border-l-dashed bg-paper',
    err: 'bg-ink text-paper border-ink',
  } as const;
  return (
    <div className={`rounded-xl border border-line border-l-4 border-l-ink px-4 py-3 text-[13px] mb-3 ${map[tone]}`}>
      {children}
    </div>
  );
}

// --- Field ---
export function Field({
  label,
  required = false,
  hint,
  className = '',
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-medium text-ink uppercase tracking-wide">
        {label} {required && <b className="text-ink">*</b>}
      </span>
      {children}
      {hint && <span className="text-xs text-muted font-mono">{hint}</span>}
    </label>
  );
}

const inputCls =
  'border border-line rounded-md h-11 px-3.5 text-sm bg-paper text-ink w-full outline-none hover:border-ink focus:border-ink focus:border-2 focus-visible:outline-none';
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} !h-auto py-3 ${props.className ?? ''}`} />;
}

// --- KPI ---
export function Kpi({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="bg-surface border border-line rounded-xl px-6 py-5">
      <small className="text-muted text-xs">{label}</small>
      <b className="block text-[26px] font-semibold text-ink mt-1">{value}</b>
    </div>
  );
}

// --- Empty ---
export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center py-8 text-muted text-sm">{children}</div>;
}
