import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandLockup } from "./BrandLockup";

describe("BrandLockup", () => {
  it("exposes the exact approved product identity", () => {
    const { container } = render(<BrandLockup compact />);
    expect(
      screen.getByRole("img", { name: "HostHunter by Catalyst Group Solutions" }),
    ).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("brand-lockup-compact");
  });
});
