// Centralised Motion Design Tokens & Variants (preserved from original HospitalOS)
import type { MotionPreset, MotionSettings } from '../../types/config';

export const DEFAULT_MOTION_SETTINGS: MotionSettings = {
  preset: 'balanced',
  heroAnimation: true,
  scrollReveal: true,
  pointerParallax: true,
  pageTransitions: true,
  buttonMicroInteractions: true,
  durationScale: 1,
};

export const MOTION_DURATION = {
  fast: 0.16,
  standard: 0.28,
  emphasis: 0.45,
} as const;

export const MOTION_EASE = {
  editorial: [0.22, 1, 0.36, 1] as [number, number, number, number],
  sharp: [0.4, 0, 0.2, 1] as [number, number, number, number],
};

export const MOTION_SPRING = {
  gentle: { stiffness: 120, damping: 24, mass: 0.9 },
  tactile: { stiffness: 360, damping: 28, mass: 0.7 },
};

export function getPresetMultiplier(preset: MotionPreset): number {
  if (preset === 'minimal') return 0.45;
  if (preset === 'expressive') return 1.25;
  return 1;
}

export function getLineRevealVariant(enabled: boolean, delay = 0, durationScale = 1) {
  if (!enabled) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
    };
  }
  return {
    initial: { opacity: 0, y: 20 },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        duration: MOTION_DURATION.emphasis * durationScale,
        delay,
        ease: MOTION_EASE.editorial,
      },
    },
  };
}

export function getScrollRevealProps(enabled: boolean, delay = 0, durationScale = 1) {
  if (!enabled) {
    return {
      initial: { opacity: 1, y: 0 },
      whileInView: { opacity: 1, y: 0 },
      viewport: { once: true, amount: 0.15 },
    };
  }
  return {
    initial: { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: {
      duration: MOTION_DURATION.standard * durationScale,
      delay,
      ease: MOTION_EASE.editorial,
    },
  };
}
