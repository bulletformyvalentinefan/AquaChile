// Componentes UI reutilizables con props tipadas.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { EstadoSolicitud } from '../lib/types';

type BtnVariant = 'solid' | 'ghost';

export function Button({
  variant = 'solid',
  sm = false,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; sm?: boolean }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-none font-medium whitespace-nowrap transition disabled:opacity-40 disabled:cursor-not-allowed';
  const size = sm ? 'h-8 px-3 text-[12px]' : 'h-10 px-5 text-[13px]';
  const styles =
    variant === 'solid'
      ? 'bg-ink text-bone hover:bg-[#2b2926] active:translate-y-px'
      : 'bg-transparent text-ink border border-ink hover:bg-linen';
  return <button type="button" className={`${base} ${size} ${styles} ${className}`} {...rest} />;
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`bg-paper border border-line p-5 ${className}`}>{children}</div>;
}

export function Chip({ solid = false, children, className = '' }: { solid?: boolean; children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full h-7 px-3 text-xs font-medium border whitespace-nowrap ${
        solid ? 'bg-ink text-bone border-ink' : 'bg-transparent text-bark border-line'
      } ${className}`}
    >
      {children}
    </span>
  );
}

// Solo el último estado se destaca en sólido.
export function EstadoChip({ estado }: { estado: EstadoSolicitud }) {
  return <Chip solid={estado === 'Finalizada'}>{estado}</Chip>;
}

const PALETA = ['#000000', '#2b2926', '#6a6965', '#8b8982', '#3d3b37'];

export function iniciales(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  let h = 0;
  for (const ch of name) h += ch.charCodeAt(0);
  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-bone font-medium flex-shrink-0"
      style={{ width: size, height: size, background: PALETA[h % PALETA.length], fontSize: size * 0.36 }}
      title={name}
    >
      {iniciales(name)}
    </span>
  );
}

export function Alert({ tone = 'info', children }: { tone?: 'info' | 'err'; children: ReactNode }) {
  const cls = tone === 'err' ? 'bg-danger-bg border-l-danger text-danger' : 'bg-linen border-l-ink';
  return (
    <div role={tone === 'err' ? 'alert' : 'status'} className={`border border-line border-l-2 px-4 py-3 text-[13px] mb-4 ${cls}`}>
      {children}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  required = false,
  error,
  className = '',
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor} className="text-[11px] font-medium text-ink uppercase tracking-[0.12em]">
        {label} {required && <b aria-hidden>*</b>}
      </label>
      {children}
      {error && (
        <span id={`${htmlFor}-error`} className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

const inputCls =
  'border border-line rounded-none h-11 px-3.5 text-[14px] bg-paper text-ink w-full outline-none hover:border-ink focus:border-ink aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-bg';

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${className}`} />;
}
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${className}`} />;
}
export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} !h-auto py-3 ${className}`} />;
}

export function Kpi({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="bg-surface border-t border-ink px-5 py-4">
      <small className="text-bark text-xs">{label}</small>
      <b className="block text-[26px] font-normal text-ink mt-1 tracking-[-0.03em]">{value}</b>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center py-8 text-bark text-sm">{children}</div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-[-0.03em] text-ink">{title}</h1>
        {subtitle && <p className="text-bark text-[13px] mt-1">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
