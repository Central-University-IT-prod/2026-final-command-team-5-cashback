import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type React from "react";
import AdminCategoryDetail from "./AdminCategoryDetail";
import "@/i18n";
import i18n from "@/i18n";

const useAdminCashbackDetailMock = vi.fn();
const useChangeCashbackStatusMutationMock = vi.fn();
const useUpdateCashbackMutationMock = vi.fn();
const useUpsertCashbackBudgetMutationMock = vi.fn();

vi.mock("@/components/AppLayout", () => ({
  AppLayout: ({
    children,
    activeSection,
  }: {
    children: React.ReactNode;
    activeSection?: string;
  }) => (
    <div data-testid="app-layout" data-active-section={activeSection}>
      {children}
    </div>
  ),
}));

vi.mock("@/hooks/use-admin-queries", () => ({
  ADMIN_DEFAULT_PERIOD: "2026-03",
  useAdminCashbackDetail: (...args: unknown[]) => useAdminCashbackDetailMock(...args),
  useChangeCashbackStatusMutation: (...args: unknown[]) =>
    useChangeCashbackStatusMutationMock(...args),
  useUpdateCashbackMutation: (...args: unknown[]) => useUpdateCashbackMutationMock(...args),
  useUpsertCashbackBudgetMutation: (...args: unknown[]) =>
    useUpsertCashbackBudgetMutationMock(...args),
}));

const detailData = {
  cashback: {
    cashbackId: "cashback-1",
    name: "Travel",
    engName: "Travel",
    subtitle: "Travel cashback",
    iconUrl: "https://static.cashback.local/icons/travel.svg",
    status: "active",
    cashbackPercentMin: 5,
    cashbackPercentMax: 10,
    cashbackPercentDefault: 7,
    cashbackPercentSource: "manual",
    period: "2026-03",
    budget: {
      period: "2026-03",
      budgetLimit: 100000,
      budgetReserved: 0,
      budgetSpent: 20000,
      budgetAvailable: 80000,
      hardCap: true,
      budgetState: "available",
    },
  },
  stats: {
    impressions: 100,
    selections: 20,
    spendOperations: 10,
    gmvFact: 20000,
  },
  vm: {
    id: "cashback-1",
    name: "Travel",
    subtitle: "Travel cashback",
    iconKey: "\u2708\uFE0F",
    rateMin: 5,
    rateMax: 10,
    defaultRate: 7,
    budget: 100000,
    spent: 20000,
    reserved: 0,
    available: 80000,
    status: "active",
    budgetState: "available",
    periodMonth: "2026-03",
    clientsSelected: 20,
    clientsActive: 10,
    spendOperations: 10,
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
    hardCap: true,
  },
  history: [],
};

function renderDetail(
  initialEntry:
    | string
    | {
        pathname: string;
        state?: unknown;
      },
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/admin" element={<div>Overview page</div>} />
        <Route path="/admin/categories" element={<div>Categories page</div>} />
        <Route path="/admin/categories/:id" element={<AdminCategoryDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("AdminCategoryDetail", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");

    useAdminCashbackDetailMock.mockReturnValue({
      data: detailData,
      isLoading: false,
    });
    useChangeCashbackStatusMutationMock.mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    });
    useUpdateCashbackMutationMock.mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    });
    useUpsertCashbackBudgetMutationMock.mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    });
  });

  it("keeps overview active and navigates back to overview when opened from dashboard", () => {
    renderDetail({
      pathname: "/admin/categories/cashback-1",
      state: {
        fromAdminSection: "overview",
        backTo: "/admin",
      },
    });

    expect(screen.getByTestId("app-layout")).toHaveAttribute("data-active-section", "overview");

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByText("Overview page")).toBeInTheDocument();
  });

  it("defaults to categories when no navigation state is provided", () => {
    renderDetail("/admin/categories/cashback-1");

    expect(screen.getByTestId("app-layout")).toHaveAttribute("data-active-section", "categories");

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByText("Categories page")).toBeInTheDocument();
  });
});
