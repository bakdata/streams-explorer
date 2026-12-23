import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Search from "../components/Search";

const nodes = [
  { id: "ns/app", label: "app", node_type: "streaming-app" },
  { id: "orders", label: "orders", node_type: "topic" },
  { id: "index", label: "index", node_type: "sink" },
];

const renderSearch = (focusedId?: string) => {
  const onChange = vi.fn();
  render(
    <Search
      nodes={nodes}
      statuses={new Map()}
      focusedId={focusedId}
      onChange={onChange}
    />
  );
  return { onChange, input: screen.getByRole("combobox") };
};

const search = async (input: HTMLElement, value: string) => {
  await userEvent.type(input, value);
  return screen.findAllByTestId("node-option");
};

describe("Search", () => {
  it("should find nodes and show their icon", async () => {
    const { input, onChange } = renderSearch();
    const options = await search(input, "ORD");
    expect(options).toHaveLength(1);
    expect(within(options[0]).getByTestId("node-icon"))
      .toHaveAttribute("src", "topic.svg");

    await userEvent.click(options[0]);
    expect(onChange).toHaveBeenCalledWith("orders");
  });

  it("should show the label of the focused node", () => {
    expect(renderSearch("ns/app").input).toHaveValue("app");
  });

  it("should clear the focused node", async () => {
    const { onChange } = renderSearch("ns/app");
    await userEvent.click(screen.getByLabelText("Clear search"));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("should replace missing icons", async () => {
    const [option] = await search(renderSearch().input, "index");
    const icon = within(option).getByTestId("node-icon");
    fireEvent.error(icon);
    expect(icon).toHaveAttribute("src", "unknown.svg");
  });
});
