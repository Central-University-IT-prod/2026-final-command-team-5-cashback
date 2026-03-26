import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import "@/i18n";
import i18n from "@/i18n";
import AdminCategoryCreate from "./AdminCategoryCreate";

const useAdminPeriodsOverviewMock = vi.fn();
const useCreateCashbackMutationMock = vi.fn();
const useChangeCashbackStatusMutationMock = vi.fn();
const createCashbackMutateAsyncMock = vi.fn();
const changeCashbackStatusMutateAsyncMock = vi.fn();

vi.mock("@/components/AppLayout", () => ({
  AppLayout: ({
    children,
    navItems,
  }: {
    children: React.ReactNode;
    navItems?: unknown[];
  }) => (
    <div data-testid="app-layout" data-nav-count={navItems?.length ?? 0}>
      {children}
    </div>
  ),
}));

vi.mock("@/hooks/use-admin-queries", () => ({
  ADMIN_DEFAULT_PERIOD: "2026-03",
  useAdminPeriodsOverview: () => useAdminPeriodsOverviewMock(),
  useCreateCashbackMutation: () => useCreateCashbackMutationMock(),
  useChangeCashbackStatusMutation: () => useChangeCashbackStatusMutationMock(),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/categories/new"]}>
      <Routes>
        <Route path="/admin/categories" element={<div>Categories page</div>} />
        <Route path="/admin/categories/new" element={<AdminCategoryCreate />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("AdminCategoryCreate", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");

    createCashbackMutateAsyncMock.mockReset();
    changeCashbackStatusMutateAsyncMock.mockReset();
    createCashbackMutateAsyncMock.mockResolvedValue({
      cashbackId: "11111111-1111-1111-1111-111111111111",
    });

    useAdminPeriodsOverviewMock.mockReturnValue({
      data: [{ id: "2026-03" }],
    });
    useCreateCashbackMutationMock.mockReturnValue({
      isPending: false,
      mutateAsync: createCashbackMutateAsyncMock,
    });
    useChangeCashbackStatusMutationMock.mockReturnValue({
      isPending: false,
      mutateAsync: changeCashbackStatusMutateAsyncMock,
    });
  });

  it("renders the shared client-card preview workspace", () => {
    renderPage();

    expect(screen.getAllByText("Client card").length).toBeGreaterThan(0);
    expect(screen.getAllByText("New category").length).toBeGreaterThan(0);
    expect(screen.getAllByText("up to 3%").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/100.?000 ₽/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { name: "Period" })).not.toBeInTheDocument();
    expect(screen.queryByText("Fill in the details to see a preview")).not.toBeInTheDocument();
  });

  it("submits full cashback percent bounds for new categories", async () => {
    renderPage();

    fireEvent.change(screen.getByPlaceholderText("Russian name"), {
      target: { value: "New category" },
    });
    fireEvent.change(screen.getByPlaceholderText("Default %"), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Budget/), {
      target: { value: "50000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create cashback" }));

    await waitFor(() =>
      expect(createCashbackMutateAsyncMock).toHaveBeenCalledWith({
        name: "New category",
        engName: undefined,
        iconUrl: "https://static.cashback.local/icons/emoji-%F0%9F%93%8B.svg",
        cashbackPercentMin: 0,
        cashbackPercentMax: 100,
        cashbackPercentDefault: 5,
        period: "2026-03",
        budget: {
          period: "2026-03",
          budgetLimit: 50000,
          hardCap: true,
        },
      }),
    );
  }, 15_000);
});
