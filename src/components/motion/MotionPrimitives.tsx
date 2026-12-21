import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

export const MARKET_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const fadeInVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.28, ease: MARKET_EASE },
  },
};

export const slideUpVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: MARKET_EASE },
  },
};

export const staggerContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: MARKET_EASE },
  },
};

interface PageTransitionProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  className,
  ...rest
}) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -4 }}
    transition={{ duration: 0.2, ease: MARKET_EASE }}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

interface RevealOnScrollProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
}

export const RevealOnScroll: React.FC<RevealOnScrollProps> = ({
  children,
  delay = 0,
  className,
  ...rest
}) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.04 }}
    transition={{ duration: 0.26, delay, ease: MARKET_EASE }}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

interface StaggerGridProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

export const StaggerGrid: React.FC<StaggerGridProps> = ({
  children,
  className,
  ...rest
}) => (
  <motion.div
    variants={staggerContainerVariants}
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, amount: 0.04 }}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

export const StaggerCard: React.FC<StaggerGridProps> = ({
  children,
  className,
  ...rest
}) => (
  <motion.div variants={staggerItemVariants} className={className} {...rest}>
    {children}
  </motion.div>
);
