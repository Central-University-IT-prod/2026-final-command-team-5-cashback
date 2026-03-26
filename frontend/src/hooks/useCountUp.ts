import React, { useState, useEffect, useRef, useCallback } from "react";

interface UseCountUpOptions {
  duration?: number;      // ms, default 1200
  delay?: number;         // ms, default 0
  startOnView?: boolean;  // запуск при попадании в viewport, default true
  formatter?: (n: number) => string;
}

function defaultFormatter(n: number): string {
  return Math.round(n).toLocaleString("ru-RU");
}

/**
 * Анимирует число от 0 до target.
 * Запускается при попадании в viewport (IntersectionObserver) или сразу (startOnView: false).
 * Easing: easeOutCubic.
 *
 * Использование:
 *   const { value, ref } = useCountUp(2847, { duration: 1200 });
 *   return <span ref={ref}>{value}</span>;
 *
 * ref — callback ref, совместим с любым HTML-элементом.
 */
export function useCountUp(target: number, options?: UseCountUpOptions) {
  const {
    duration = 1200,
    delay = 0,
    startOnView = true,
    formatter = defaultFormatter,
  } = options ?? {};

  const [value, setValue] = useState(() => formatter(0));
  const rafRef = useRef<number>(0);
  const startedRef = useRef(false);
  const [element, setElement] = useState<HTMLElement | null>(null);

  // Callback ref — fires when DOM element is attached/detached
  const ref = useCallback((el: HTMLElement | null) => {
    setElement(el);
  }, []) as React.RefCallback<HTMLElement>;

  // Мemoized start function — зависит от target/duration/delay/formatter
  const start = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setValue(formatter(target));
      return;
    }

    const startTime = performance.now() + delay;

    const tick = (now: number) => {
      if (now < startTime) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      setValue(formatter(target * eased));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setValue(formatter(target));
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [target, duration, delay, formatter]);

  // Сброс при смене target (например, при переключении месяца)
  useEffect(() => {
    startedRef.current = false;
    setValue(formatter(0));
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, [target, formatter]);

  // Запуск анимации
  useEffect(() => {
    if (!startOnView) {
      start();
      return;
    }

    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          start();
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [start, startOnView, element]);

  // Cleanup RAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return { value, ref };
}
