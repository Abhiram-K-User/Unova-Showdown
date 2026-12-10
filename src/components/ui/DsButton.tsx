import type { ButtonHTMLAttributes } from 'react';

export type DsButtonVariant = 'primary' | 'gold' | 'neutral' | 'danger';
export type DsButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLS: Record<DsButtonVariant, string> = {
  primary: 'ds-btn-primary ds-btn-shine',
  gold: 'ds-btn-gold',
  neutral: 'ds-btn-neutral',
  danger: 'ds-btn-danger',
};

const SIZE_CLS: Record<DsButtonSize, string> = {
  sm: 'px-2.5 py-1 text-xs rounded-md',
  md: 'px-3.5 py-2 text-sm rounded-md',
  lg: 'px-4 py-3 text-base rounded-lg',
};

interface DsButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: DsButtonVariant;
  size?: DsButtonSize;
}

export function DsButton({
  variant = 'neutral',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: DsButtonProps) {
  return (
    <button
      type={type}
      className={`ds-btn font-bold cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_CLS[variant]} ${SIZE_CLS[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
