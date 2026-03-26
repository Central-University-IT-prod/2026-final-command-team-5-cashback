import { describe, it, expect, vi } from "vitest";
import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LayoutDashboard, Grid3X3 } from "lucide-react";
import { AppSidebar, type NavItem } from "./AppSidebar";
import "@/i18n";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    logout: vi.fn(),
  }),
}));

vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({
    theme: "light",
    toggle: vi.fn(),
  }),
}));

const items: NavItem[] = [
  {
    section: "overview",
    label: "Overview",
    to: "/admin",
    end: true,
    icon: <LayoutDashboard size={20} />,
  },
  {
    section: "categories",
    label: "Categories",
    to: "/admin/categories",
    icon: <Grid3X3 size={20} />,
  },
];

function renderSidebar(activeSection?: string) {
  render(
    <MemoryRouter initialEntries={["/admin/categories/123"]}>
      <AppSidebar items={items} activeSection={activeSection} />
    </MemoryRouter>,
  );

  const desktopSidebar = document.querySelector("aside");
  if (!desktopSidebar) {
    throw new Error("desktop sidebar not rendered");
  }

  return within(desktopSidebar);
}

describe("AppSidebar", () => {
  it("navigates to admin overview when clicking the logo", () => {
    const sidebar = renderSidebar();

    expect(sidebar.getByRole("link", { name: /PieBack/i })).toHaveAttribute("href", "/admin");
  });

  it("highlights overview when detail page overrides the active section", () => {
    const sidebar = renderSidebar("overview");

    expect(sidebar.getByRole("link", { name: "Overview" })).toHaveClass("border-t-yellow");
    expect(sidebar.getByRole("link", { name: "Categories" })).not.toHaveClass("border-t-yellow");
  });

  it("highlights categories when detail page override points to categories", () => {
    const sidebar = renderSidebar("categories");

    expect(sidebar.getByRole("link", { name: "Categories" })).toHaveClass("border-t-yellow");
    expect(sidebar.getByRole("link", { name: "Overview" })).not.toHaveClass("border-t-yellow");
  });

  it("falls back to pathname matching when no active section override is provided", () => {
    const sidebar = renderSidebar();

    expect(sidebar.getByRole("link", { name: "Categories" })).toHaveClass("border-t-yellow");
    expect(sidebar.getByRole("link", { name: "Overview" })).not.toHaveClass("border-t-yellow");
  });
});
