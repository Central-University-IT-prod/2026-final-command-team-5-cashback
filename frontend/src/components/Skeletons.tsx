import React from "react";

function SkeletonBlock({ className }: { className: string }) {
  return (
    <div className={`bg-t-bg-tertiary rounded animate-pulse ${className}`} />
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-card border border-t-border-primary rounded-2xl p-4">
      <SkeletonBlock className="h-4 w-40 mb-4" />
      <SkeletonBlock className="h-3 w-56 mb-2" />
      <SkeletonBlock className="h-3 w-44 mb-6" />
      <SkeletonBlock className="h-40 w-full" />
    </div>
  );
}

export function SkeletonMetricCardSimple() {
  return (
    <div className="bg-card border border-t-border-primary rounded-2xl p-4">
      <SkeletonBlock className="h-3 w-24 mb-2" />
      <SkeletonBlock className="h-8 w-28" />
    </div>
  );
}

export function SkeletonMetricCardWithBar() {
  return (
    <div className="bg-card border border-t-border-primary rounded-2xl p-4">
      <SkeletonBlock className="h-3 w-28 mb-2" />
      <SkeletonBlock className="h-9 w-16 mb-3" />
      <SkeletonBlock className="h-2.5 w-full rounded-full" />
    </div>
  );
}

type TableVariant = "dashboard" | "categories" | "periods" | "audit";

function getColumns(variant: TableVariant) {
  switch (variant) {
    case "categories":
      return [
        {
          tdClassName: "w-10 px-4 py-3",
          headerSkeletonClassName: "h-3 w-6 rounded",
          skeletonClassName: "h-4 w-4 rounded",
        },
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-24",
          skeletonClassName: "h-4 w-56",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-10 ml-auto",
          skeletonClassName: "h-4 w-20 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-14 ml-auto",
          skeletonClassName: "h-4 w-24 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-14 ml-auto",
          skeletonClassName: "h-4 w-24 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-6 ml-auto",
          skeletonClassName: "h-4 w-10 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-14 ml-auto",
          skeletonClassName: "h-6 w-24 ml-auto rounded-lg",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-12 ml-auto",
          skeletonClassName: "h-4 w-16 ml-auto",
        },
      ];
    case "periods":
      return [
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-20",
          skeletonClassName: "h-4 w-40",
        },
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-16",
          skeletonClassName: "h-6 w-24 rounded-lg",
        },
        {
          tdClassName: "px-4 py-3 text-right hidden md:table-cell",
          headerSkeletonClassName: "h-3 w-12 ml-auto",
          skeletonClassName: "h-4 w-10 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right hidden md:table-cell",
          headerSkeletonClassName: "h-3 w-14 ml-auto",
          skeletonClassName: "h-4 w-20 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right hidden md:table-cell",
          headerSkeletonClassName: "h-3 w-12 ml-auto",
          skeletonClassName: "h-4 w-20 ml-auto",
        },
      ];
    case "audit":
      return [
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-16",
          skeletonClassName: "h-4 w-40",
        },
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-24",
          skeletonClassName: "h-4 w-72",
        },
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-14",
          skeletonClassName: "h-4 w-24",
        },
      ];
    case "dashboard":
    default:
      return [
        {
          tdClassName: "px-4 py-3",
          headerSkeletonClassName: "h-3 w-24",
          skeletonClassName: "h-4 w-48",
        },
        {
          tdClassName: "px-4 py-3 text-right hidden md:table-cell",
          headerSkeletonClassName: "h-3 w-10 ml-auto",
          skeletonClassName: "h-4 w-20 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right hidden md:table-cell",
          headerSkeletonClassName: "h-3 w-14 ml-auto",
          skeletonClassName: "h-4 w-20 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right hidden md:table-cell",
          headerSkeletonClassName: "h-3 w-12 ml-auto",
          skeletonClassName: "h-4 w-20 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-8 ml-auto",
          skeletonClassName: "h-4 w-10 ml-auto",
        },
        {
          tdClassName: "px-4 py-3 text-right",
          headerSkeletonClassName: "h-3 w-12 ml-auto",
          skeletonClassName: "h-6 w-24 ml-auto rounded-lg",
        },
      ];
  }
}

export function SkeletonTable({
  rows = 5,
  variant = "dashboard",
}: {
  rows?: number;
  variant?: TableVariant;
}) {
  const columns = getColumns(variant);
  const containerClassName =
    variant === "categories"
      ? "bg-card border border-t-border-primary rounded-2xl overflow-x-auto"
      : "bg-card border  border-t-border-primary rounded-2xl overflow-hidden";
  const tableClassName =
    variant === "categories" ? "w-full min-w-[760px]" : "w-full";

  return (
    <div className={containerClassName}>
      <table className={tableClassName}>
        <thead>
          <tr className="border-b  border-t-border-primary">
            {columns.map((col, index) => (
              <th key={index} className={col.tdClassName}>
                <SkeletonBlock className={col.headerSkeletonClassName} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <tr
              key={rowIndex}
              className="border-b  border-t-border-secondary last:border-0"
            >
              {columns.map((col, colIndex) => (
                <td key={colIndex} className={col.tdClassName}>
                  <SkeletonBlock className={col.skeletonClassName} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonAdminCategoryDetail() {
  return (
    <div className="p-4 md:p-6 pt-14 md:pt-6">
      <div className="mb-4">
        <SkeletonBlock className="h-4 w-24" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <SkeletonBlock className="h-14 w-14 rounded-2xl" />
          <div>
            <SkeletonBlock className="h-6 w-48 mb-2" />
            <SkeletonBlock className="h-6 w-24 rounded-lg" />
          </div>
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-10 w-28 rounded-xl" />
          <SkeletonBlock className="h-10 w-28 rounded-xl" />
        </div>
      </div>

      <div className="bg-card border border-t-border-primary rounded-2xl p-6 mb-6">
        <div className="flex items-end justify-between gap-4 mb-3">
          <div>
            <SkeletonBlock className="h-3 w-36 mb-2" />
            <SkeletonBlock className="h-7 w-44" />
          </div>
        </div>
        <div className="mb-2">
          <SkeletonBlock className="h-3 w-56" />
        </div>
        <SkeletonBlock className="h-2.5 w-full rounded-full" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <SkeletonMetricCardSimple />
        <SkeletonMetricCardSimple />
        <SkeletonMetricCardSimple />
        <SkeletonMetricCardSimple />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <SkeletonMetricCardSimple />
        <SkeletonMetricCardSimple />
        <SkeletonMetricCardSimple />
        <SkeletonMetricCardSimple />
      </div>

      <div className="mb-3">
        <SkeletonBlock className="h-5 w-40" />
      </div>
      <SkeletonTable variant="audit" rows={6} />
    </div>
  );
}

export function SkeletonAdminAnalytics() {
  return (
    <div className="p-4 md:p-6 pt-14 md:pt-6">
      <div className="mb-6">
        <SkeletonBlock className="h-7 w-40" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-[auto_auto_auto] gap-6">
        <div className="bg-card border border-t-border-primary rounded-2xl p-6 lg:row-span-2">
          <SkeletonBlock className="h-5 w-44 mb-2" />
          <SkeletonBlock className="h-3 w-60 mb-5" />
          <div className="space-y-4">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index}>
                <div className="flex justify-between mb-2">
                  <SkeletonBlock className="h-4 w-44" />
                  <SkeletonBlock className="h-4 w-24" />
                </div>
                <SkeletonBlock className="h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-t-border-primary rounded-2xl p-6">
          <SkeletonBlock className="h-5 w-56 mb-5" />
          <SkeletonBlock className="h-[250px] w-full rounded-xl" />
        </div>

        <div className="bg-card border border-t-border-primary rounded-2xl p-6">
          <SkeletonBlock className="h-5 w-40 mb-2" />
          <SkeletonBlock className="h-3 w-60 mb-5" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between">
                <SkeletonBlock className="h-4 w-52" />
                <SkeletonBlock className="h-4 w-10" />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-t-border-primary rounded-2xl p-6 lg:col-span-2">
          <SkeletonBlock className="h-5 w-48 mb-2" />
          <SkeletonBlock className="h-3 w-60 mb-5" />
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index}>
                <div className="flex justify-between mb-2">
                  <SkeletonBlock className="h-4 w-52" />
                  <SkeletonBlock className="h-4 w-24" />
                </div>
                <SkeletonBlock className="h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
