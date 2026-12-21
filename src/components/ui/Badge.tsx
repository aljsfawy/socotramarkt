import React from 'react';
import { cn } from '../../lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger';
}

const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-[#F6F7F5] text-[#252B29] border-[#DCE4DF]',
  primary: 'bg-[#123D32] text-white border-[#123D32]',
  secondary: 'bg-[#E9F5F0] text-[#123D32] border-[#C5E3D6]',
  accent: 'bg-[#FDF5E6] text-[#9A6708] border-[#F3D89F]',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5',
      styles[variant],
      className
    )}
  >
    {children}
  </span>
);
