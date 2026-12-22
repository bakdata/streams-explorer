import { fireEvent, render, screen, within } from "@testing-library/react";
import Search from "../components/Search";

const nodes = [
  { id: "ns/app", label: "app", node_type: "streaming-app" },
  { id: "orders", label: "orders", node_type: "topic" },
  { id: "index", label: "index", node_type: "sink" },
];

const renderSearch = (focusedId?: string) => {
  const onSelect = vi.fn();
  render(<Search nodes={nodes} focusedId={focusedId} onSelect={onSelect} />);
  return { onSelect, input: screen.getByRole("combobox") };
};

const search = async (input: HTMLElement, value: string) => {
  fireEvent.mouseDown(input);
  fireEvent.change(input, { target: { value } });
  return screen.findAllByTestId("node-option");
};

describe("Search", () => {
  it("should find nodes and show their icon", async () => {
    const { input, onSelect } = renderSearch();
    const options = await search(input, "ORD");
    expect(options).toHaveLength(1);
    expect(within(options[0]).getByTestId("node-icon"))
      .toHaveAttribute("src", "topic.svg");

    fireEvent.click(options[0]);
    expect(onSelect).toHaveBeenCalledWith("orders");
    expect(input).toHaveValue("orders");
  });

  it("should show the label of the focused node", () => {
    expect(renderSearch("ns/app").input).toHaveValue("app");
  });

  it("should replace missing icons", async () => {
    const [option] = await search(renderSearch().input, "index");
    const icon = within(option).getByTestId("node-icon");
    fireEvent.error(icon);
    expect(icon).toHaveAttribute("src", "unknown.svg");
  });
});
