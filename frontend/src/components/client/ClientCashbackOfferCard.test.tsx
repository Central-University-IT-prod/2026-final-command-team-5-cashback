import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import "@/i18n";
import i18n from "@/i18n";
import { ClientCashbackOfferCard } from "./ClientCashbackOfferCard";

describe("ClientCashbackOfferCard", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders the shared client card content and budget warning state", () => {
    render(
      <ClientCashbackOfferCard
        title="Travel"
        predictedCashbackPercent={12}
        budgetState="low"
        palette={{ bg: "bg-orange-100", text: "text-orange-500" }}
        iconKey="✈️"
      />,
    );

    expect(screen.getByText("Travel")).toBeInTheDocument();
    expect(screen.getByText("up to 12%")).toBeInTheDocument();
    expect(screen.getByText("Budget running low")).toBeInTheDocument();
  });
});
