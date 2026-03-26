import * as React from "react";

import { cn } from "@/lib/utils";
import { ClientDesktopTopbar } from "@/components/layout/ClientDesktopTopbar";

type Props = {
  children: React.ReactNode;
  title?: string;
  className?: string;
  contentClassName?: string;
  mobileBottomPaddingClassName?: string;
};

export function ClientPageShell({
  children,
  title,
  className,
  contentClassName,
  mobileBottomPaddingClassName = "pb-[env(safe-area-inset-bottom)] md:pb-0",
}: Props) {
  return (
    <div
      className={cn(
        "flex min-h-[100dvh] flex-col bg-transparent overscroll-y-contain md:items-center",
        mobileBottomPaddingClassName,
        className,
      )}
    >
      <ClientDesktopTopbar title={title} />
      <div className={cn("w-full", contentClassName)}>{children}</div>
    </div>
  );
}
