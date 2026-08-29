import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { detail } from "../test/fixtures";
import { HostDetails } from "./HostDetails";

vi.mock("./ProcessActivity", () => ({
  ProcessActivity: ({ endpointId }: { endpointId: string }) => (
    <section aria-label="Process activity">Processes for {endpointId}</section>
  ),
}));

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

  it("renders all CIM detail groups and field evidence inertly", async () => {
    const user = userEvent.setup();
    render(<HostDetails detail={detail} error="" loading={false} onRetry={vi.fn()} />);
    expect(screen.getByRole("region", { name: "Host details" })).toHaveTextContent("FIN-WS01");
    for (const heading of [
      "Host identity",
      "Membership",
      "Operating system",
      "Hardware",
      "Network and time",
    ]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
    expect(screen.getByText("Enterprise")).toBeInTheDocument();
    expect(screen.getByText("16.0 GiB")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Evidence" }));
    for (const heading of ["Collection target", "Provenance", "Field-level evidence"])
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.getByText("access denied")).toBeInTheDocument();
    expect(screen.getByText("Denied")).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Evidence" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Processes" })).toHaveFocus();
    expect(screen.getByRole("region", { name: "Process activity" })).toHaveTextContent(
      detail.summary.endpoint_id,
    );
  });

  it("truthfully reports missing field-level evidence", async () => {
    const user = userEvent.setup();
    render(
      <HostDetails
        detail={{ ...detail, observation: {} }}
        error=""
        loading={false}
        onRetry={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("tab", { name: "Evidence" }));
    expect(screen.getByText("No field-level results were reported.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Overview" }));
    expect(screen.getAllByText("Not reported").length).toBeGreaterThan(3);
  });

  it("provides a compact dismissible details sheet", () => {
    const onClose = vi.fn();
    render(
      <HostDetails
        compact
        detail={detail}
        error=""
        loading={false}
        onClose={onClose}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Host details" })).toBeInTheDocument();
    screen.getByRole("button", { name: "Close endpoint details" }).click();
    expect(onClose).toHaveBeenCalled();
  });
});
