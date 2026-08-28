import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { host } from "../test/fixtures";
import { HostList } from "./HostList";

describe("HostList", () => {
  it("is an accessible keyboard selection fallback", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<HostList hosts={[host]} selectedId={host.endpoint_id} total={2} onSelect={onSelect} />);
    expect(screen.getByRole("region", { name: "Host list" })).toBeInTheDocument();
    expect(screen.getByLabelText("1 of 2 hosts shown")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: /FIN-WS01/ });
    expect(button).toHaveAttribute("aria-current", "true");
    await user.click(button);
    expect(onSelect).toHaveBeenCalledWith(host.endpoint_id);
  });

  it("shows the filter-empty state", () => {
    render(<HostList hosts={[]} selectedId={null} total={2} onSelect={vi.fn()} />);
    expect(screen.getByText("No hosts match")).toBeInTheDocument();
  });
});
