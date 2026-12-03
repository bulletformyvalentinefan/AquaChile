// Componentes UI reutilizables. Un solo módulo con dos variantes visuales:
// "panel" para la consola interna y "public" para el portal de postulación.
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import type { EstadoSolicitud } from '../lib/types';

type Look = 'public' | 'panel';
type BtnVariant = 'solid' | 'ghost' | 'danger' | 'success';
type ChipTone = 'neutral' | 'pendiente' | 'proceso' | 'exito' | 'rechazo';

const BTN_BASE: Record<Look, string> = {
  panel: 'rounded-[10px] font-medium',
  public: 'rounded-none font-medium',
};

const BTN_SOLID: Record<Look, string> = {
  panel: 'bg-ink text-paper hover:bg-[#23211f] active:scale-[.97]',
  public: 'bg-ink text-bone hover:bg-[#2b2926] active:translate-y-px',
};

const BTN_GHOST: Record<Look, string> = {
  panel: 'bg-paper text-ink border-[1.5px] border-ink hover:bg-surface active:scale-[.97]',
  public: 'bg-transparent text-ink border border-ink hover:bg-linen',
};

const BTN_DANGER: Record<Look, string> = {
  panel: 'bg-danger text-paper hover:opacity-90 active:scale-[.97]',
  public: 'bg-danger text-bone hover:opacity-90',
};

const BTN_SUCCESS: Record<Look, string> = {
  panel: 'bg-exito text-ink hover:bg-[#98d6ae] active:scale-[.97]',
  public: 'bg-exito text-ink hover:bg-[#98d6ae]',
};

// Spinner local: hereda el color del texto; aria-busy del botón ya anuncia el estado.
function Spinner() {
  return (
    <span
      aria-hidden
      className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

export function Button({
  variant = 'solid',
  sm = false,
  look = 'panel',
  className = '',
  loading = false,
  disabled,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; sm?: boolean; look?: Look; loading?: boolean }) {
  const base = `inline-flex items-center justify-center gap-2 whitespace-nowrap transition disabled:opacity-40 disabled:cursor-not-allowed ${BTN_BASE[look]}`;
  const size = sm ? 'h-8 px-3 text-[12px]' : 'h-10 px-5 text-[13px]';
  const styles = variant === 'solid'
    ? BTN_SOLID[look]
    : variant === 'danger'
      ? BTN_DANGER[look]
      : variant === 'success'
        ? BTN_SUCCESS[look]
        : BTN_GHOST[look];
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${size} ${styles} ${className}`}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

// Mismo botón de la consola, pero navegando con React Router.
export function LinkButton({
  variant = 'ghost',
  sm = true,
  look = 'panel',
  className = '',
  children,
  ...rest
}: LinkProps & { variant?: BtnVariant; sm?: boolean; look?: Look }) {
  const base = `inline-flex items-center justify-center gap-2 whitespace-nowrap transition ${BTN_BASE[look]}`;
  const size = sm ? 'h-8 px-3 text-[12px]' : 'h-10 px-5 text-[13px]';
  const styles = variant === 'solid'
    ? BTN_SOLID[look]
    : variant === 'danger'
      ? BTN_DANGER[look]
      : variant === 'success'
        ? BTN_SUCCESS[look]
        : BTN_GHOST[look];
  return (
    <Link className={`${base} ${size} ${styles} ${className}`} {...rest}>
      {children}
    </Link>
  );
}

// Enlace externo con el mismo lenguaje visual que los botones.
export function AnchorButton({
  variant = 'ghost',
  sm = true,
  look = 'panel',
  className = '',
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: BtnVariant; sm?: boolean; look?: Look }) {
  const base = `inline-flex items-center justify-center gap-2 whitespace-nowrap transition ${BTN_BASE[look]}`;
  const size = sm ? 'h-8 px-3 text-[12px]' : 'h-10 px-5 text-[13px]';
  const styles = variant === 'solid'
    ? BTN_SOLID[look]
    : variant === 'danger'
      ? BTN_DANGER[look]
      : variant === 'success'
        ? BTN_SUCCESS[look]
        : BTN_GHOST[look];
  return (
    <a className={`${base} ${size} ${styles} ${className}`} {...rest}>
      {children}
    </a>
  );
}

export function Card({ look = 'panel', className = '', children }: { look?: Look; className?: string; children: ReactNode }) {
  const radius = look === 'panel' ? 'rounded-xl' : '';
  return <div className={`bg-paper border border-line ${radius} p-5 ${className}`}>{children}</div>;
}

// Encabezado de sección dentro de una tarjeta.
export function CardTitle({ title, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h2>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const CHIP_TONE: Record<ChipTone, string> = {
  neutral: 'bg-surface text-muted border-line',
  pendiente: 'bg-pendiente text-ink border-pendiente',
  proceso: 'bg-proceso text-ink border-proceso',
  exito: 'bg-exito text-ink border-exito',
  rechazo: 'bg-rechazo text-ink border-rechazo',
};

// Los estados se guardan en minúscula, pero se muestran con mayúscula inicial.
export function capitalizar(texto: string): string {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

// Mismo estado, mismo color en toda la consola.
export function toneEstado(estado: string): ChipTone {
  const clave = estado.trim().toLowerCase();
  if (clave === 'pendiente') return 'pendiente';
  if (clave === 'en proceso' || clave === 'procesando') return 'proceso';
  if (['finalizada', 'aceptada', 'aprobada', 'aprobado', 'publicada', 'completada', 'listo', 'enviado'].includes(clave)) return 'exito';
  if (['rechazada', 'cancelada', 'error'].includes(clave)) return 'rechazo';
  return 'neutral';
}

export function Chip({
  solid = false,
  tone = 'neutral',
  look = 'panel',
  children,
  className = '',
}: {
  solid?: boolean;
  tone?: ChipTone;
  look?: Look;
  children: ReactNode;
  className?: string;
}) {
  const cierre = 'inline-flex items-center gap-1.5 rounded-full h-7 px-3 text-xs font-medium border whitespace-nowrap transition-colors duration-200';
  if (look === 'public') {
    const t = solid ? 'bg-ink text-bone border-ink' : 'bg-transparent text-bark border-line';
    return <span className={`${cierre} ${t} ${className}`}>{children}</span>;
  }
  const t = solid ? 'bg-ink text-paper border-ink' : CHIP_TONE[tone];
  return <span className={`${cierre} ${t} ${className}`}>{children}</span>;
}

export function EstadoChip({ estado, look = 'panel' }: { estado: EstadoSolicitud; look?: Look }) {
  return (
    <Chip look={look} tone={toneEstado(estado)}>
      {estado}
    </Chip>
  );
}

const PALETA: Record<Look, string[]> = {
  panel: ['#d6f0e0', '#f8d6cc', '#f5dcc8', '#eceae6'],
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
  const texto = look === 'panel' ? 'text-ink font-semibold' : 'text-bone font-medium';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full flex-shrink-0 ${texto}`}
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
        ? 'bg-paper border-l-ink'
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
      ? 'text-[12px] font-medium tracking-[-0.01em] text-ink'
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
  const radius = look === 'panel' ? 'rounded-lg text-sm' : 'rounded-none text-[14px]';
  return `border border-line ${radius} h-11 px-3.5 bg-paper text-ink w-full outline-none transition hover:border-ink focus:border-ink aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-bg`;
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

// Métrica de la banda de indicadores: siempre dentro de una superficie con divisores.
export function Kpi({
  label,
  value,
  icon,
  hint,
  cargando = false,
  className = '',
}: {
  label: string;
  value: ReactNode;
  icon?: string;
  hint?: string;
  cargando?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-3 bg-paper px-5 py-4 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <small className="text-[12px] font-medium leading-snug text-muted">{label}</small>
        {icon && (
          <span className="material-symbols-rounded shrink-0 text-[20px] text-muted2" aria-hidden>
            {icon}
          </span>
        )}
      </div>
      {cargando ? (
        <>
          <span className="h-8 w-20 rounded-md bg-surface animate-pulse" aria-hidden />
          <span className="sr-only">Cargando</span>
        </>
      ) : (
        <>
          <b className="text-[34px] font-semibold leading-none tracking-[-0.04em] text-ink tabular-nums">{value}</b>
          {hint && <span className="text-[11px] leading-snug text-muted">{hint}</span>}
        </>
      )}
    </div>
  );
}

export function Empty({ children, look = 'panel' }: { children: ReactNode; look?: Look }) {
  return <div className={`text-center py-8 text-sm ${look === 'panel' ? 'text-muted' : 'text-bark'}`}>{children}</div>;
}

export function Dato({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-[11px] font-medium leading-snug text-muted">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-ink">{children || '—'}</dd>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, look = 'panel' }: { title: string; subtitle?: string; actions?: ReactNode; look?: Look }) {
  if (look === 'public') {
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
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        <h1 className="titulo text-[clamp(1.6rem,2.4vw,2.1rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-ink">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
