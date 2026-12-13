'use client';

import { motion } from 'framer-motion';

const sizeMap = {
  sm: { box: 'h-12 w-12', mb: 'mb-4' },
  md: { box: 'h-16 w-16', mb: 'mb-6' },
  lg: { box: 'h-20 w-20', mb: 'mb-6' },
} as const;

type SuccessCheckmarkProps = {
  size?: keyof typeof sizeMap;
  className?: string;
  /** When false, skips the outer margin used under form success titles. */
  withMargin?: boolean;
};

export function SuccessCheckmark({
  size = 'md',
  className = '',
  withMargin = true,
}: SuccessCheckmarkProps) {
  const { box, mb } = sizeMap[size];

  return (
    <div
      className={`relative mx-auto flex items-center justify-center ${box} ${
        withMargin ? mb : ''
      } ${className}`.trim()}
      aria-hidden
    >
      <motion.span
        className="absolute inset-0 rounded-full bg-emerald-100"
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 1.55], opacity: [0.7, 0] }}
        transition={{ duration: 0.85, ease: 'easeOut' }}
      />
      <motion.svg
        viewBox="0 0 52 52"
        className={`relative ${box} text-emerald-600`}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 16 }}
      >
        <motion.circle
          cx="26"
          cy="26"
          r="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        />
        <motion.path
          d="M15.5 27 L22.5 34 L36.5 18.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.4, delay: 0.35, ease: 'easeOut' }}
        />
      </motion.svg>
    </div>
  );
}
