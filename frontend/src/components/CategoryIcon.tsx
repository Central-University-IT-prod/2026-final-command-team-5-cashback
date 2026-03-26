import type { ReactNode } from "react";
import { categoryIconMap, defaultCategoryIcon, getCategoryIconKey } from "@/lib/categoryIcons";

interface CategoryIconProps {
  emoji?: string;
  iconKey?: string;
  name?: string;
  iconUrl?: string;
  className?: string;
  size?: number;
  strokeWidth?: number;
}

export function CategoryIcon({
  emoji,
  iconKey,
  name,
  iconUrl,
  className,
  size = 18,
  strokeWidth = 1.75,
}: CategoryIconProps): ReactNode {
  const resolvedIconKey = getCategoryIconKey({ name, iconUrl }) ?? iconKey;
  const Icon =
    (resolvedIconKey && categoryIconMap[resolvedIconKey]) ||
    (emoji && categoryIconMap[emoji]) ||
    defaultCategoryIcon;
  return <Icon className={className} size={size} strokeWidth={strokeWidth} />;
}
