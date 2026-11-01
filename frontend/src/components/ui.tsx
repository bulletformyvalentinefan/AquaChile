// Componentes UI reutilizables. Un solo módulo con dos variantes visuales:
// "panel" para la consola interna y "public" para el portal de postulación.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { EstadoSolicitud } from '../lib/types';

type Look = 'public' | 'panel';
type BtnVariant = 'solid' | 'ghost';

const BTN_BASE: Record<Look, string> = {
  panel: 'rounded-[10px] font-medium',
  public: 'rounded-none font-medium',
};

const BTN_SOLID: Record<Look, string> = {
  panel: 'bg-ink text-paper hover:bg-[#383633] active:scale-[.98]',
  public: 'bg-ink text-bone hover:bg-[#2b2926] active:translate-y-px',
};

const BTN_GHOST: Record<Look, string> = {
  panel: 'bg-paper text-ink border-[1.5px] border-ink hover:bg-surface',
  public: 'bg-transparent text-ink border border-ink hover:bg-linen',
};

export function Button({
  variant = 'solid',
  sm = false,
  look = 'panel',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; sm?: boolean; look?: Look }) {
  const base = `inline-flex items-center justify-center gap-2 whitespace-nowrap transition disabled:opacity-40 disabled:cursor-not-allowed ${BTN_BASE[look]}`;
  const size = sm ? 'h-8 px-3 text-[12px]' : 'h-10 px-5 text-[13px]';
  const styles = variant === 'solid' ? BTN_SOLID[look] : BTN_GHOST[look];
  return <button type="button" className={`${base} ${size} ${styles} ${className}`} {...rest} />;
}

export function Card({ look = 'panel', className = '', children }: { look?: Look; className?: string; children: ReactNode }) {
  const radius = look === 'panel' ? 'rounded-xl' : '';
  return <div className={`bg-paper border border-line ${radius} p-5 ${className}`}>{children}</div>;
}

export function Chip({
  solid = false,
  look = 'panel',
  children,
  className = '',
}: {
  solid?: boolean;
  look?: Look;
  children: ReactNode;
  className?: string;
}) {
  const tone =
    look === 'panel'
      ? solid
        ? 'bg-ink text-paper border-ink'
        : 'bg-paper text-muted border-line'
      : solid
        ? 'bg-ink text-bone border-ink'
        : 'bg-transparent text-bark border-line';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full h-7 px-3 text-xs font-medium border whitespace-nowrap ${tone} ${className}`}>
      {children}
    </span>
  );
}

// Solo el último estado se destaca en sólido.
export function EstadoChip({ estado, look = 'panel' }: { estado: EstadoSolicitud; look?: Look }) {
  return (
    <Chip look={look} solid={estado === 'Finalizada'}>
      {estado}
    </Chip>
  );
}

const PALETA: Record<Look, string[]> = {
  panel: ['#211F1D', '#3A3835', '#6E6B65', '#8A8781', '#383633'],
  public: ['#000000', '#2b2926', '#6a6965', '#8b8982', '#3d3b37'],
};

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

export function Avatar({ name, size = 32, look = 'panel' }: { name: string; size?: number; look?: Look }) {
  let h = 0;
  for (const ch of name) h += ch.charCodeAt(0);
  const paleta = PALETA[look];
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full flex-shrink-0 ${
        look === 'panel' ? 'text-paper font-semibold' : 'text-bone font-medium'
      }`}
      style={{ width: size, height: size, background: paleta[h % paleta.length], fontSize: size * 0.36 }}
      title={name}
    >
      {iniciales(name)}
    </span>
  );
}

export function Alert({ tone = 'info', look = 'panel', children }: { tone?: 'info' | 'err'; look?: Look; children: ReactNode }) {
  const cls =
    tone === 'err'
      ? 'bg-danger-bg border-l-danger text-danger'
      : look === 'panel'
        ? 'bg-surface border-l-ink'
        : 'bg-linen border-l-ink';
  const shape =
    look === 'panel'
      ? 'rounded-xl border border-line border-l-4 px-4 py-3 text-[13px] mb-4'
      : 'border border-line border-l-2 px-4 py-3 text-[13px] mb-4';
  return (
    <div role={tone === 'err' ? 'alert' : 'status'} className={`${shape} ${cls}`}>
      {children}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  required = false,
  error,
  look = 'panel',
  className = '',
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  look?: Look;
  className?: string;
  children: ReactNode;
}) {
  const labelCls =
    look === 'panel'
      ? 'text-xs font-medium text-ink uppercase tracking-wide'
      : 'text-[11px] font-medium text-ink uppercase tracking-[0.12em]';
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor} className={labelCls}>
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

function inputCls(look: Look): string {
  const radius = look === 'panel' ? 'rounded-md text-sm' : 'rounded-none text-[14px]';
  return `border border-line ${radius} h-11 px-3.5 bg-paper text-ink w-full outline-none hover:border-ink focus:border-ink aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-bg`;
}

export function Input({ look = 'panel', className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { look?: Look }) {
  return <input {...props} className={`${inputCls(look)} ${className}`} />;
}
export function Select({ look = 'panel', className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement> & { look?: Look }) {
  return <select {...props} className={`${inputCls(look)} ${className}`} />;
}
export function Textarea({ look = 'panel', className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { look?: Look }) {
  return <textarea {...props} className={`${inputCls(look)} !h-auto py-3 ${className}`} />;
}

export function Kpi({ label, value, look = 'panel' }: { label: string; value: ReactNode; look?: Look }) {
  if (look === 'public') {
    return (
      <div className="bg-surface border-t border-ink px-5 py-4">
        <small className="text-bark text-xs">{label}</small>
        <b className="block text-[26px] font-normal text-ink mt-1 tracking-[-0.03em]">{value}</b>
      </div>
    );
  }
  return (
    <div className="bg-paper border border-line rounded-xl px-5 py-4">
      <small className="text-muted text-xs">{label}</small>
      <b className="block text-[26px] font-semibold text-ink mt-1">{value}</b>
    </div>
  );
}

export function Empty({ children, look = 'panel' }: { children: ReactNode; look?: Look }) {
  return <div className={`text-center py-8 text-sm ${look === 'panel' ? 'text-muted' : 'text-bark'}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions, look = 'panel' }: { title: string; subtitle?: string; actions?: ReactNode; look?: Look }) {
  const titleCls =
    look === 'panel' ? 'text-2xl font-semibold text-ink' : 'font-display text-3xl font-normal tracking-[-0.03em] text-ink';
  const subtitleCls = look === 'panel' ? 'text-muted text-[13px] mt-1' : 'text-bark text-[13px] mt-1';
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className={titleCls}>{title}</h1>
        {subtitle && <p className={subtitleCls}>{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
