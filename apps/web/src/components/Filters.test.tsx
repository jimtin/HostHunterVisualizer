import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { emptyFilters } from "../filterHosts";
import { host } from "../test/fixtures";
import { Filters } from "./Filters";

describe("Filters", () => {
  it("exposes reported facets and filter actions", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <Filters filters={emptyFilters} hosts={[host]} onChange={onChange} />,
    );
    await user.type(screen.getByPlaceholderText(/Search hostname/), "FIN");
    expect(onChange).toHaveBeenCalledWith({ ...emptyFilters, search: "F" });
    await user.selectOptions(screen.getByLabelText("Membership"), "domain:example.test");
    expect(onChange).toHaveBeenCalledWith({ ...emptyFilters, membership: "domain:example.test" });
    await user.selectOptions(screen.getByLabelText("Operating system"), "Windows");
    await user.selectOptions(screen.getByLabelText("Status"), "partial");
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeDisabled();
    rerender(
      <Filters filters={{ ...emptyFilters, search: "FIN" }} hosts={[host]} onChange={onChange} />,
    );
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onChange).toHaveBeenLastCalledWith(emptyFilters);
  });
});
