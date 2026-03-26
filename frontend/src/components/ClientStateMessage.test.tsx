import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ClientStateBanner, ClientStateCard } from "./ClientStateMessage";

describe("ClientStateBanner", () => {
  it("renders title", () => {
    render(<ClientStateBanner title="You're offline" />);
    expect(screen.getByText("You're offline")).toBeInTheDocument();
  });

  it("renders description when provided", () => {
    render(<ClientStateBanner title="Error" description="Check your connection" />);
    expect(screen.getByText("Check your connection")).toBeInTheDocument();
  });

  it("does not render description when omitted", () => {
    render(<ClientStateBanner title="Error" />);
    expect(screen.queryByText("Check your connection")).not.toBeInTheDocument();
  });

  it("renders icon when provided", () => {
    render(<ClientStateBanner title="Error" icon={<span data-testid="icon" />} />);
    expect(screen.getByTestId("icon")).toBeInTheDocument();
  });

  it("does not render icon slot when omitted", () => {
    render(<ClientStateBanner title="Error" />);
    expect(screen.queryByTestId("icon")).not.toBeInTheDocument();
  });

  it("renders action when provided", () => {
    render(
      <ClientStateBanner
        title="Error"
        action={<button data-testid="retry-btn">Retry</button>}
      />,
    );
    expect(screen.getByTestId("retry-btn")).toBeInTheDocument();
  });
});

describe("ClientStateCard", () => {
  it("renders title", () => {
    render(<ClientStateCard title="Couldn't load data" />);
    expect(screen.getByText("Couldn't load data")).toBeInTheDocument();
  });

  it("renders description when provided", () => {
    render(<ClientStateCard title="Error" description="Please try again." />);
    expect(screen.getByText("Please try again.")).toBeInTheDocument();
  });

  it("does not render description when omitted", () => {
    const { container } = render(<ClientStateCard title="Error" />);
    expect(container.querySelectorAll("p").length).toBe(0);
  });

  it("renders icon when provided", () => {
    render(<ClientStateCard title="Error" icon={<span data-testid="card-icon" />} />);
    expect(screen.getByTestId("card-icon")).toBeInTheDocument();
  });

  it("renders action button when provided", () => {
    render(
      <ClientStateCard
        title="Error"
        action={<button data-testid="card-action">Retry</button>}
      />,
    );
    expect(screen.getByTestId("card-action")).toBeInTheDocument();
  });

  it("applies extra className", () => {
    const { container } = render(
      <ClientStateCard title="Error" className="custom-class" />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
  });
});
