import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Login } from "./Login";

describe("Login", () => {
  it("validates and submits the operator password", async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockResolvedValue(undefined);
    render(<Login expired onLogin={onLogin} />);
    expect(screen.getByText(/session expired/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the operator password");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onLogin).toHaveBeenCalledWith("secret");
  });

  it("keeps a rejected login recoverable", async () => {
    const user = userEvent.setup();
    render(<Login onLogin={vi.fn().mockRejectedValue(new Error("no"))} />);
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to sign in");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });
});
