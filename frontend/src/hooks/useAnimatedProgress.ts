import React, { useState, useEffect, useCallback } from "react";

/**
 * Анимирует прогресс-бар от 0% до targetPercent через CSS transition.
 * Запускается при попадании контейнера в viewport (IntersectionObserver).
 *
 * Использование:
 *   const { width, transition, ref } = useAnimatedProgress(65, { delay: 200 });
 *   return (
 *     <div ref={ref} className="h-[3px] rounded-full bg-gray-200">
 *       <div className="h-full rounded-full bg-accent" style={{ width, transition }} />
 *     </div>
 *   );
 *
 * ref — callback ref, совместим с любым HTML-элементом.
 */
export function useAnimatedProgress(
  targetPercent: number,
  options?: { delay?: number; duration?: number }
) {
  const { delay = 0, duration = 600 } = options ?? {};

  const [width, setWidth] = useState("0%");
  const [cssTransition, setCssTransition] = useState("none");
  const [element, setElement] = useState<HTMLElement | null>(null);

  // Callback ref
  const ref = useCallback((el: HTMLElement | null) => {
    setElement(el);
  }, []) as React.RefCallback<HTMLElement>;

  useEffect(() => {
    if (!element) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (reducedMotion) {
            setWidth(`${targetPercent}%`);
          } else {
            setCssTransition(
              `width ${duration}ms cubic-bezier(0.25, 0.1, 0.25, 1) ${delay}ms`
            );
            setWidth(`${targetPercent}%`);
          }
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [element, targetPercent, delay, duration]);

  // Сброс при смене targetPercent (например, при переключении месяца)
  useEffect(() => {
    setWidth("0%");
    setCssTransition("none");
  }, [targetPercent]);

  return { width, transition: cssTransition, ref };
}
