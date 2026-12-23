import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import nock from "nock";
import App from "../components/App";

vi.mock("../components/graph/Visualization", () => ({
  default: () => <div data-testid="graph" />,
}));

const api = () => nock("http://localhost");

const graph = {
  directed: true,
  multigraph: false,
  graph: {},
  nodes: [
    {
      id: "test-app",
      label: "test-app-name",
      node_type: "streaming-app",
      x: 0,
      y: 0,
    },
    {
      id: "test-topic",
      label: "test-topic-name",
      node_type: "topic",
      x: 10,
      y: 0,
    },
  ],
  edges: [{ source: "test-app", target: "test-topic" }],
};

const renderApp = (url: string) => {
  window.history.replaceState(null, "", url);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
};

const currentPath = () => window.location.pathname + window.location.search;
const pipelineSelect = () => screen.getByTestId("pipeline-select");
const searchInput = () =>
  within(screen.getByTestId("node-select")).getByRole("combobox");

const mockGraph = (pipeline?: string) =>
  api()
    .get("/api/graph")
    .query(pipeline ? { pipeline_name: pipeline } : {})
    .reply(200, graph);

describe("Streams Explorer", () => {
  beforeEach(() => {
    localStorage.clear();
    api().persist().get("/api/pipelines").reply(200, {
      pipelines: ["test-pipeline"],
    });
    for (const id of ["test-app", "test-topic"]) {
      api().persist().get(`/api/node/${id}`).reply(200, {
        node_id: id,
        node_type: "topic",
        info: [],
      });
    }
  });

  afterEach(() => {
    nock.cleanAll();
  });

  const mockMetrics = () => api().get("/api/metrics").reply(200, []);

  it("should show all pipelines without url parameters", async () => {
    mockMetrics();
    mockGraph();
    renderApp("/");
    await screen.findByTestId("graph");
    expect(pipelineSelect()).toHaveTextContent("All pipelines");
    expect(searchInput()).toHaveValue("");
    expect(screen.queryByTestId("details")).not.toBeInTheDocument();
  });

  it("should open the pipeline and node of the url", async () => {
    mockMetrics();
    mockGraph("test-pipeline");
    renderApp("/?pipeline=test-pipeline&focus-node=test-app");
    expect(await screen.findByTestId("details"))
      .toHaveTextContent("test-app-name");
    expect(pipelineSelect()).toHaveTextContent("test-pipeline");
    await waitFor(() => expect(searchInput()).toHaveValue("test-app-name"));
  });

  it("should report an unknown focus-node", async () => {
    mockMetrics();
    mockGraph();
    renderApp("/?focus-node=missing");
    await screen.findAllByText(`Node "missing" doesn't exist`);
  });

  it("should update the url parameters", async () => {
    mockMetrics();
    mockGraph("test-pipeline");
    mockGraph();
    renderApp("/?pipeline=test-pipeline");
    await screen.findByTestId("graph");

    await userEvent.type(searchInput(), "topic");
    await userEvent.click(await screen.findByTestId("node-option"));
    expect(currentPath()).toBe(
      "/?pipeline=test-pipeline&focus-node=test-topic"
    );
    expect(await screen.findByTestId("details"))
      .toHaveTextContent("test-topic-name");

    await userEvent.click(screen.getByLabelText("Close details"));
    await waitFor(() =>
      expect(screen.queryByTestId("details")).not.toBeInTheDocument()
    );

    await userEvent.click(pipelineSelect());
    await userEvent.click(
      await screen.findByRole("option", { name: "All pipelines" })
    );
    expect(currentPath()).toBe("/");
    expect(searchInput()).toHaveValue("");
  });

  it("should redirect to all pipelines if one is not found", async () => {
    mockMetrics();
    mockGraph();
    api().persist().get("/api/graph?pipeline_name=missing").reply(404, {
      detail: "Pipeline 'missing' not found",
    });
    const update = api().post("/api/update").reply(200, "null");
    renderApp("/?pipeline=missing");

    await screen.findAllByText("Pipeline 'missing' not found");
    await screen.findByTestId("graph");
    expect(update.isDone()).toBe(true);
    expect(currentPath()).toBe("/");
    expect(pipelineSelect()).toHaveTextContent("All pipelines");
  });

  it("should update and retry if a pipeline is not found", async () => {
    mockMetrics();
    api().get("/api/graph?pipeline_name=new").reply(404);
    mockGraph("new");
    const update = api().post("/api/update").reply(200, "null");
    renderApp("/?pipeline=new");

    await screen.findByTestId("graph");
    expect(update.isDone()).toBe(true);
    expect(currentPath()).toBe("/?pipeline=new");
    expect(pipelineSelect()).toHaveTextContent("new");
  });

  it("should show an error if the graph can't be loaded", async () => {
    mockMetrics();
    api().get("/api/graph").reply(500);
    renderApp("/");
    expect(await screen.findByText("Could not load the graph"))
      .toBeInTheDocument();
  });

  it("should report a failed update and keep the graph", async () => {
    mockMetrics();
    mockGraph();
    renderApp("/");
    await screen.findByTestId("graph");

    mockMetrics();
    api().post("/api/update").reply(200, "null");
    api().get("/api/graph").reply(500);
    await userEvent.click(screen.getByLabelText("Update graph"));
    await screen.findAllByText("Failed loading graph");
    expect(screen.getByTestId("graph")).toBeInTheDocument();
  });

  it("should remember that metrics are off and not fetch them", async () => {
    mockMetrics();
    mockGraph();
    const { unmount } = renderApp("/");
    await screen.findByTestId("graph");
    await userEvent.click(screen.getByTestId("settings-button"));
    await userEvent.click(await screen.findByRole("radio", { name: "Off" }));
    expect(localStorage.getItem("metrics-interval")).toBe("0");
    unmount();

    nock.removeInterceptor({ hostname: "localhost", path: "/api/metrics" });
    const metrics = mockMetrics();
    mockGraph();
    renderApp("/");
    await screen.findByTestId("graph");
    await waitFor(() =>
      expect(screen.queryByTestId("metrics-progress")).not.toBeInTheDocument()
    );
    expect(metrics.isDone()).toBe(false);
  });
});
