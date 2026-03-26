import React from "react";
import { categoryIconMap, defaultCategoryIcon } from "@/lib/categoryIcons";

interface Props {
  iconKey?: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function AdminCategoryIcon({ iconKey, size = 16, strokeWidth = 1.75, className }: Props) {
  const Icon = (iconKey && categoryIconMap[iconKey]) || defaultCategoryIcon;
  return <Icon size={size} strokeWidth={1.8} className={className ?? "text-t-text-secondary"} />;
}
