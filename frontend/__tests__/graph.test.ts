import { GraphRenderer } from "../components/graph/GraphRenderer";
import {
  buildModel,
  formatMetrics,
  getActiveEdges,
  getStatus,
} from "../components/graph/model";
import { getPipelines, placeLabels } from "../components/graph/pipelineLabels";
import { lightTheme } from "../components/graph/theme";

const measure = (text: string) => text.length * 7;

const build = (
  nodes: Record<string, { type?: string; pipelines?: string[]; x?: number }>,
  edges: [string, string][]
) =>
  buildModel(
    {
      directed: true,
      multigraph: false,
      graph: {},
      nodes: Object.entries(nodes).map(([id, { type, pipelines, x }]) => ({
        id,
        label: id,
        node_type: type ?? "topic",
        pipelines,
        x,
        y: 0,
      })),
      edges: edges.map(([source, target]) => ({ source, target })),
    },
    measure
  );

describe("cards", () => {
  it("should fit the full name", () => {
    const name = "a-very-long-topic-name-that-must-never-be-truncated";
    const { nodes } = build({ [name]: {} }, []);
    expect(nodes[0].width).toBeGreaterThan(measure(name));
  });

  it("should show the available metrics", () => {
    const text = (metric: object) =>
      formatMetrics({ node_id: "node", ...metric }).map(({ text }) => text);

    expect(text({})).toEqual([]);
    expect(text({ replicas: 2, replicas_available: 1, consumer_lag: 0 }))
      .toEqual(["1/2 replicas", "lag 0"]);
    expect(text({ replicas: 1, consumer_lag: null })).toEqual(["1 replicas"]);
    expect(
      text({ messages_in: 80_000, messages_out: 10, topic_size: 1.1e9 })
    ).toEqual(["in 80,000/s", "out 10/s", "size 1.1B"]);
    expect(text({ connector_tasks: 1, consumer_read_rate: 1 }))
      .toEqual(["1 task", "read 1/s"]);
  });

  it("should warn about a high lag", () => {
    const warning = (consumer_lag: number) =>
      formatMetrics({ node_id: "app", consumer_lag })[0].warning;
    expect(warning(10)).toBe(false);
    expect(warning(15_200)).toBe(true);
  });

  it("should derive the status of an app", () => {
    const status = (state: string, replicas: (number | null)[]) =>
      getStatus({ id: "app", state, replicas });
    expect(status("Failed", [1, 1])).toBe("failed");
    expect(status("BackOff", [0, 1])).toBe("failed");
    expect(status("Unknown", [0, 0])).toBe("paused");
    expect(status("Unknown", [null, null])).toBe("paused");
    expect(status("Started", [1, 2])).toBe("running");
  });
});

describe("active edges", () => {
  const app = { type: "streaming-app" };
  const connector = { type: "connector" };

  it("should follow the messages of topics", () => {
    const model = build({ in: {}, app, out: {} }, [
      ["in", "app"],
      ["app", "out"],
    ]);
    expect([
      ...getActiveEdges(model, [
        { node_id: "in", messages_out: 1 },
        { node_id: "out", messages_in: 0 },
      ]),
    ]).toEqual(["in->app"]);
  });

  it("should stop at apps without replicas", () => {
    const model = build({ in: {}, app, out: {} }, [
      ["in", "app"],
      ["app", "out"],
    ]);
    const metrics = [
      { node_id: "app", replicas: 0 },
      { node_id: "in", messages_out: 1 },
      { node_id: "out", messages_in: 1 },
    ];
    expect(getActiveEdges(model, metrics).size).toBe(0);
  });

  it("should stop in front of apps that don't read", () => {
    const model = build({ in: {}, app, out: {} }, [
      ["in", "app"],
      ["app", "out"],
    ]);
    expect([
      ...getActiveEdges(model, [
        { node_id: "in", messages_out: 1 },
        { node_id: "out", messages_in: 1 },
        { node_id: "app", replicas: 1, consumer_read_rate: 0 },
      ]),
    ]).toEqual(["app->out"]);
  });

  it("should depend on the tasks of connectors", () => {
    const model = build({ in: {}, connector, sink: { type: "database" } }, [
      ["in", "connector"],
      ["connector", "sink"],
    ]);
    const active = (connector_tasks: number) =>
      getActiveEdges(model, [
        { node_id: "connector", consumer_read_rate: 1, connector_tasks },
      ]).size;
    expect(active(1)).toBe(2);
    expect(active(0)).toBe(0);
  });
});

describe("pipeline labels", () => {
  const model = build(
    {
      a1: { pipelines: ["a"], x: 0 },
      shared: { pipelines: ["a", "b"], x: 500 },
      b1: { pipelines: ["b"], x: 1000 },
    },
    [["a1", "shared"], ["shared", "b1"]]
  );

  it("should be hidden for a single pipeline", () => {
    expect(getPipelines(build({ a1: { pipelines: ["a"] } }, []))).toEqual([]);
  });

  it("should detect pipelines that continue another one", () => {
    expect(
      getPipelines(model).map(({ name, isDownstream }) => [name, isDownstream])
    ).toEqual([["a", false], ["b", true]]);
  });

  it("should count failures and not cover nodes or each other", () => {
    const zoom = 0.1;
    const labels = placeLabels(
      getPipelines(model),
      model.nodes,
      new Set(["b1"]),
      zoom,
      measure
    );
    expect(labels.map(({ name, count }) => [name, count])).toEqual([
      ["b", "1 failed"],
      ["a", ""],
    ]);
    for (const label of labels) {
      for (const { x, y } of model.nodes) {
        const isInside = x * zoom > label.x
          && x * zoom < label.x + label.width
          && y * zoom > label.y
          && y * zoom < label.y + label.height;
        expect(isInside).toBe(false);
      }
    }
  });
});

describe("renderer", () => {
  it("should follow the view without waiting for a frame", () => {
    const [still, motion] = [0, 1].map(() => document.createElement("canvas"));
    const model = build({ a: {}, b: { x: 500 } }, [["a", "b"]]);
    const renderer = new GraphRenderer(still, motion, model);
    renderer.setTheme(lightTheme);
    renderer.setActiveEdges(new Set(["a->b"]));
    renderer.setSize(800, 600);

    renderer.setView({ x: 10, y: 20, zoom: 2 });

    for (const canvas of [still, motion]) {
      expect(canvas.getContext("2d")!.setTransform)
        .toHaveBeenCalledWith(2, 0, 0, 2, 10, 20);
    }
    renderer.destroy();
  });
});
