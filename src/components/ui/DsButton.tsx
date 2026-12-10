import type { ButtonHTMLAttributes } from 'react';

export type DsButtonVariant = 'primary' | 'daily' | 'secondary' | 'ghost' | 'danger';
export type DsButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLS: Record<DsButtonVariant, string> = {
  primary: 'ds-btn-primary',
  daily: 'ds-btn-daily',
  secondary: 'ds-btn-secondary',
  ghost: 'ds-btn-ghost',
  danger: 'ds-btn-danger',
};

const SIZE_CLS: Record<DsButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-3 text-base',
};

interface DsButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: DsButtonVariant;
  size?: DsButtonSize;
  retroPress?: boolean;
}

export function DsButton({
  variant = 'secondary',
  size = 'md',
  retroPress = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: DsButtonProps) {
  return (
    <button
      type={type}
      className={`ds-btn font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        retroPress ? 'ds-cta-press' : ''
      } ${VARIANT_CLS[variant]} ${SIZE_CLS[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
