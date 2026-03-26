import { Variants, Transition } from "framer-motion";

// === Базовый easing ===
export const ease = [0.25, 0.1, 0.25, 1.0] as const;
export const easeOut = [0.0, 0.0, 0.2, 1.0] as const;

// === Проверка reduced motion ===
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// === Fade in снизу (для секций) ===
export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease },
  },
};

// === Stagger контейнер ===
export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};

// === Stagger item ===
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease },
  },
};

// === Scale при нажатии ===
export const pressable = {
  whileTap: { scale: 0.97 },
  transition: { type: "spring", stiffness: 400, damping: 25 } as Transition,
};

// === Bounce при выборе ===
export const selectBounce: Variants = {
  idle: { scale: 1 },
  selected: {
    scale: [1, 1.05, 0.97, 1],
    transition: { duration: 0.35, ease },
  },
};

// === Shake при ошибке ===
export const shake: Variants = {
  idle: { x: 0 },
  shake: {
    x: [0, -8, 8, -6, 6, -3, 3, 0],
    transition: { duration: 0.4 },
  },
};

// === Bottom Sheet ===
export const bottomSheet: Variants = {
  hidden: { y: "100%" },
  visible: {
    y: 0,
    transition: { type: "spring", damping: 30, stiffness: 300 },
  },
  exit: {
    y: "100%",
    transition: { duration: 0.2, ease: "easeIn" },
  },
};

// === Backdrop ===
export const backdrop: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

// === Tab indicator (layout animation) ===
export const tabIndicator = {
  layoutId: "activeTab",
  transition: { type: "spring", stiffness: 350, damping: 30 },
};

// === Page transition ===
export const pageTransition: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15, ease } },
};

// === Slide in для рекомендаций ===
export const slideInLeft: Variants = {
  hidden: { opacity: 0, x: 40 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.35, ease },
  },
};
