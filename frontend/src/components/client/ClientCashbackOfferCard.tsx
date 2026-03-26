import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Info } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/CategoryIcon";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type BudgetState = "available" | "low" | "exhausted";

interface IconPalette {
  bg: string;
  text: string;
}

interface ClientCashbackOfferCardProps {
  title: string;
  subtitle?: string;
  subtitleTooltip?: boolean;
  predictedCashbackPercent: number;
  budgetState: BudgetState;
  palette: IconPalette;
  selected?: boolean;
  interactive?: boolean;
  iconKey?: string;
  iconName?: string;
  onClick?: () => void;
  className?: string;
  indicatorClassName?: string;
  showIndicator?: boolean;
}

export function ClientCashbackOfferCard({
  title,
  subtitle,
  subtitleTooltip = false,
  predictedCashbackPercent,
  budgetState,
  palette,
  selected = false,
  interactive = false,
  iconKey,
  iconName,
  onClick,
  className,
  indicatorClassName,
  showIndicator = true,
}: ClientCashbackOfferCardProps) {
  const { t } = useTranslation();
  const isExhausted = budgetState === "exhausted";
  const isLow = budgetState === "low";
  const [subtitleOpen, setSubtitleOpen] = useState(false);
  const [subtitleTruncated, setSubtitleTruncated] = useState(false);
  const subtitleMeasureRef = useRef<HTMLElement | null>(null);
  const setSubtitleMeasureEl = useCallback((node: HTMLElement | null) => {
    subtitleMeasureRef.current = node;
  }, []);
  const subtitleManualAction = useRef<{ at: number; type: "open" | "close" | null }>({
    at: 0,
    type: null,
  });
  const dotClassName = indicatorClassName
    ? indicatorClassName
    : isExhausted
      ? "bg-m-danger"
      : isLow
        ? "bg-m-warning"
        : "bg-m-success";

  useLayoutEffect(() => {
    if (!subtitleTooltip || !subtitle) {
      setSubtitleTruncated(false);
      return;
    }

    const el = subtitleMeasureRef.current;
    if (!el) {
      return;
    }

    const update = () => {
      setSubtitleTruncated(el.scrollWidth > el.clientWidth + 1);
    };

    update();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [subtitle, subtitleTooltip, subtitleTruncated]);

  useEffect(() => {
    if (!subtitleTruncated) {
      setSubtitleOpen(false);
    }
  }, [subtitleTruncated]);

  return (
    <div
      onClick={interactive && !isExhausted ? onClick : undefined}
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-2xl bg-m-surface p-3.5",
        selected
          ? "border-2 border-m-accent bg-m-accent-subtle"
          : "border-2 border-transparent",
        interactive && !isExhausted ? "cursor-pointer" : "cursor-default",
        isExhausted && interactive ? "pointer-events-none opacity-50" : "",
        className,
      )}
    >
      {showIndicator ? (
        <div
          className={cn(
            "absolute right-3 top-3 h-2 w-2 rounded-full",
            selected ? "hidden" : dotClassName,
          )}
        />
      ) : null}

      <AnimatePresence>
        {selected && (
          <motion.div
            key="check"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", damping: 15, stiffness: 300 }}
            className="absolute right-2.5 top-2.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-m-accent"
          >
            <Check size={14} strokeWidth={2.5} className="text-m-accent-text" />
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full",
          palette.bg,
        )}
      >
        <CategoryIcon
          size={18}
          strokeWidth={1.75}
          className={palette.text}
          iconKey={iconKey}
          name={iconName ?? title}
        />
      </div>

      <p className="mt-2.5 line-clamp-2 text-[14px] font-medium text-m-text md:min-h-[40px]">
        {title}
      </p>
      {subtitle ? (
        subtitleTooltip && subtitleTruncated ? (
          <TooltipProvider delayDuration={150}>
            <Tooltip
              open={subtitleOpen}
              onOpenChange={(next) => {
                const manual = subtitleManualAction.current;
                const ignoreInstantClose =
                  manual.type === "open" && next === false && Date.now() - manual.at < 400;
                if (ignoreInstantClose) {
                  return;
                }
                setSubtitleOpen(next);
              }}
            >
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onPointerDown={(event) => {
                    if (event.pointerType === "touch") {
                      event.preventDefault();
                      event.stopPropagation();
                      setSubtitleOpen((current) => {
                        const next = !current;
                        subtitleManualAction.current = {
                          type: next ? "open" : "close",
                          at: Date.now(),
                        };
                        return next;
                      });
                      return;
                    }
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  className="group mt-1 inline-flex w-full items-center gap-1 bg-transparent p-0 text-left text-[12px] text-m-text-secondary underline decoration-dotted underline-offset-2 md:no-underline"
                >
                  <span ref={setSubtitleMeasureEl} className="min-w-0 truncate">
                    {subtitle}
                  </span>
                  <Info
                    aria-hidden="true"
                    className="size-3 shrink-0 text-m-text-tertiary md:hidden"
                    strokeWidth={2}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[260px]">
                {subtitle}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <p
            ref={subtitleTooltip ? setSubtitleMeasureEl : undefined}
            className="mt-1 truncate text-[12px] text-m-text-secondary"
          >
            {subtitle}
          </p>
        )
      ) : null}

      <div className="mt-auto pt-2">
        <p className="text-[13px] text-m-text-secondary">
          {t("clientSelect.upTo", {
            pct: predictedCashbackPercent,
          })}
        </p>
        <p
          className={cn(
            "mt-0.5 min-h-[14px] text-[10px]",
            isExhausted
              ? "text-m-danger"
              : isLow
                ? "text-m-warning"
                : "text-transparent",
          )}
        >
          {isExhausted
            ? t("clientSelect.budgetExhausted")
            : isLow
              ? t("clientSelect.budgetLow")
              : "\u00A0"}
        </p>
      </div>
    </div>
  );
}
