import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { detail } from "../test/fixtures";
import { HostDetails } from "./HostDetails";

describe("HostDetails", () => {
  it("covers loading, selection and recoverable error states", async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    const { rerender } = render(<HostDetails detail={null} error="" loading onRetry={retry} />);
    expect(screen.getByText("Loading host details")).toBeInTheDocument();
    rerender(<HostDetails detail={null} error="" loading={false} onRetry={retry} />);
    expect(screen.getByText("Select a host")).toBeInTheDocument();
    rerender(<HostDetails detail={null} error="Timed out" loading={false} onRetry={retry} />);
    expect(screen.getByRole("region", { name: "Host details" })).toHaveTextContent("Timed out");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });

  it("renders all CIM detail groups and field evidence inertly", () => {
    render(<HostDetails detail={detail} error="" loading={false} onRetry={vi.fn()} />);
    expect(screen.getByRole("region", { name: "Host details" })).toHaveTextContent("FIN-WS01");
    for (const heading of [
      "Host identity",
      "Membership",
      "Operating system",
      "Hardware",
      "Network and time",
      "Collection target",
      "Provenance",
      "Field-level evidence",
    ]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
    expect(screen.getByText("Enterprise")).toBeInTheDocument();
    expect(screen.getByText("16.0 GiB")).toBeInTheDocument();
    expect(screen.getByText("access denied")).toBeInTheDocument();
    expect(screen.getByText("Denied")).toBeInTheDocument();
  });

  it("truthfully reports missing field-level evidence", () => {
    render(
      <HostDetails
        detail={{ ...detail, observation: {} }}
        error=""
        loading={false}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText("No field-level results were reported.")).toBeInTheDocument();
    expect(screen.getAllByText("Not reported").length).toBeGreaterThan(3);
  });
});
