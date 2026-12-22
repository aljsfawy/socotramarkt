import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-l from-[#279B38] via-[#137936] to-[#0B5D28] text-white shadow-[0_8px_20px_rgba(16,115,53,0.26)] hover:brightness-105 hover:shadow-[0_10px_24px_rgba(16,115,53,0.34)] border border-transparent',
  secondary:
    'bg-gradient-to-l from-[#22A047] to-[#16813B] text-white shadow-sm hover:brightness-105 border border-transparent',
  accent:
    'bg-gradient-to-l from-[#F3B646] via-[#E9A83A] to-[#D9911E] text-[#113524] font-extrabold shadow-[0_8px_18px_rgba(233,168,58,0.30)] hover:brightness-105 border border-transparent',
  outline:
    'bg-white text-[#0E5B2D] border border-[#D8E8DD] hover:border-[#22A047] hover:bg-[#EEFAEF]',
  ghost:
    'bg-transparent text-[#162720] hover:bg-[#E7F8E9] hover:text-[#0E5B2D] border border-transparent',
  danger:
    'bg-red-600 text-white hover:bg-red-700 shadow-sm border border-transparent',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs rounded-full gap-1.5',
  md: 'px-4.5 py-2.5 text-sm rounded-2xl gap-2',
  lg: 'px-6 py-3 text-base rounded-full gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}) => {
  const isDisabled = disabled || loading;

  return (
    <motion.button
      type={type}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14 }}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#208568] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      {children}
    </motion.button>
  );
};
