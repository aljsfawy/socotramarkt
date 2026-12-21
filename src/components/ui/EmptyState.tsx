import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { MARKET_EASE } from '../motion/MotionPrimitives';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.26, ease: MARKET_EASE }}
    className={cn(
      'flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C5D2CC] bg-white/80 px-6 py-14 text-center',
      className
    )}
  >
    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E9F5F0] text-[#208568]">
      {icon}
    </div>
    <h3 className="text-lg font-extrabold text-[#123D32]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#616E6A]">
      {description}
    </p>
    {action && <div className="mt-5">{action}</div>}
  </motion.div>
);
