import React from 'react';
import { motion } from 'framer-motion';
import './Button.css';

/**
 * Reusable luxury button built with Framer Motion micro-interactions.
 * Variants: 'primary' (Forest Green), 'secondary' (Champagne Gold outline), 'ghost'
 */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'right',
  className = '',
  onClick,
  type = 'button',
  ...props
}) {
  return (
    <motion.button
      type={type}
      className={`bn-btn bn-btn--${variant} bn-btn--${size} ${className}`}
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985, y: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      {...props}
    >
      {Icon && iconPosition === 'left' && (
        <Icon className="bn-btn__icon" size={16} strokeWidth={1.7} />
      )}
      <span>{children}</span>
      {Icon && iconPosition === 'right' && (
        <Icon className="bn-btn__icon" size={16} strokeWidth={1.7} />
      )}
    </motion.button>
  );
}
