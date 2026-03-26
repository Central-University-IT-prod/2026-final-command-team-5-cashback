import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AdminStateBanner, AdminStateCard } from "./AdminStateMessage";

describe("AdminStateBanner", () => {
  it("renders title", () => {
    render(<AdminStateBanner title="Failed to load cashbacks" />);
    expect(screen.getByText("Failed to load cashbacks")).toBeInTheDocument();
  });

  it("renders description when provided", () => {
    render(<AdminStateBanner title="Error" description="Please try again." />);
    expect(screen.getByText("Please try again.")).toBeInTheDocument();
  });

  it("does not render description when omitted", () => {
    render(<AdminStateBanner title="Error" />);
    expect(screen.queryByText("Please try again.")).not.toBeInTheDocument();
  });

  it("renders icon when provided", () => {
    render(<AdminStateBanner title="Error" icon={<span data-testid="banner-icon" />} />);
    expect(screen.getByTestId("banner-icon")).toBeInTheDocument();
  });

  it("renders action when provided", () => {
    render(
      <AdminStateBanner
        title="Error"
        action={<button data-testid="retry-btn">Retry</button>}
      />,
    );
    expect(screen.getByTestId("retry-btn")).toBeInTheDocument();
  });
});

describe("AdminStateCard", () => {
  it("renders title as heading", () => {
    render(<AdminStateCard title="Couldn't load data" />);
    expect(screen.getByRole("heading", { name: "Couldn't load data" })).toBeInTheDocument();
  });

  it("renders description when provided", () => {
    render(<AdminStateCard title="Error" description="Network unavailable." />);
    expect(screen.getByText("Network unavailable.")).toBeInTheDocument();
  });

  it("does not render description when omitted", () => {
    const { container } = render(<AdminStateCard title="Error" />);
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs.length).toBe(0);
  });

  it("renders icon when provided", () => {
    render(<AdminStateCard title="Error" icon={<span data-testid="card-icon" />} />);
    expect(screen.getByTestId("card-icon")).toBeInTheDocument();
  });

  it("renders action button when provided", () => {
    render(
      <AdminStateCard
        title="Error"
        action={<button data-testid="card-action">Retry</button>}
      />,
    );
    expect(screen.getByTestId("card-action")).toBeInTheDocument();
  });

  it("applies extra className", () => {
    const { container } = render(
      <AdminStateCard title="Error" className="custom-class" />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
  });
});
