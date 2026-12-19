import React from 'react';
import { motion } from 'framer-motion';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

/**
 * Computes each book's 3D stack and fanned-separation transform values
 * so the exact same BookCover DOM nodes transition smoothly into the
 * horizontal carousel without unmounting or creating a blank lag.
 */
export function getStackTransforms(offsetFromCenter, index, total, phase, spreadStep) {
  if (phase === 'stack') {
    return {
      x: offsetFromCenter * 10,
      y: index * -10 + 34,
      z: (total - index) * 22,
      rotateX: 40,
      rotateY: -16 + offsetFromCenter * 3,
      rotateZ: -7 + index * 3.5,
      scale: 0.9 - index * 0.02,
      opacity: 1,
    };
  }

  return {
    x: offsetFromCenter * spreadStep,
    y: Math.abs(offsetFromCenter) * 14 + 8,
    z: (2 - Math.abs(offsetFromCenter)) * 38,
    rotateX: 0,
    rotateY: offsetFromCenter * -14,
    rotateZ: 0,
    scale: offsetFromCenter === 0 ? 1.04 : 0.84 - Math.abs(offsetFromCenter) * 0.06,
    opacity: Math.abs(offsetFromCenter) > 2 ? 0 : Math.abs(offsetFromCenter) > 1 ? 0.62 : 1,
  };
}

/**
 * Soft pedestal plinth shadow underneath the 3D book stack,
 * fading effortlessly away as books glide into horizontal carousel.
 */
export function BookStack({ visible }) {
  return (
    <motion.div
      className="bn-stack-plinth"
      initial={{ opacity: 0, scale: 0.78 }}
      animate={{
        opacity: visible ? 0.65 : 0,
        scale: visible ? 1 : 1.45,
      }}
      transition={{ duration: 0.7, ease: EDITORIAL_EASE }}
      aria-hidden="true"
    />
  );
}
