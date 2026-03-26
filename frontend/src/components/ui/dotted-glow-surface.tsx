import React from "react";

import { cn } from "@/lib/utils";
import { DottedGlowBackground } from "@/components/ui/dotted-glow-background";

type Props = {
  children: React.ReactNode;
  className?: string;
  glowClassName?: string;
};

export function DottedGlowSurface({ children, className, glowClassName }: Props) {
  return (
    <div className={cn("relative isolate overflow-hidden", className)}>
      <DottedGlowBackground
        className={cn(
          "pointer-events-none -z-10 opacity-95 [mask-image:radial-gradient(circle,black_55%,transparent_95%)]",
          glowClassName,
        )}
        gap={11}
        radius={1.8}
        opacity={0.95}
        glowBlur={10}
        fps={24}
        maxDpr={1.5}
        backgroundOpacity={0}
        colorLightVar="--m-text-tertiary"
        glowColorLightVar="--m-blue"
        colorDarkVar="--m-text-tertiary"
        glowColorDarkVar="--m-blue"
        speedMin={0.25}
        speedMax={1.2}
        speedScale={1}
      />
      {children}
    </div>
  );
}

