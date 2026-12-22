import type { Page, WebSocketRoute } from "@playwright/test";

const app = {
  id: "ns/app",
  label: "app",
  node_type: "streaming-app",
  x: 200,
  y: 200,
};
const topic = {
  id: "orders",
  label: "orders",
  node_type: "topic",
  x: 400,
  y: 200,
};
const otherTopic = {
  id: "payments",
  label: "payments",
  node_type: "topic",
  x: 400,
  y: 350,
};

const pipelineGraph = {
  directed: true,
  multigraph: false,
  graph: {},
  nodes: [app, topic],
  edges: [{ source: app.id, target: topic.id }],
};

const HEADER_HEIGHT = 64;

export const position = ({ x, y }: { x: number; y: number }) => ({
  x,
  y: y + HEADER_HEIGHT,
});

export const nodes = { app, topic, otherTopic };

export async function mockApi(page: Page) {
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/api\/graph\/ws$/, (ws) => {
    sockets.push(ws);
  });
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    const path = decodeURIComponent(url.pathname);
    if (path === "/api/graph") {
      const pipeline = url.searchParams.get("pipeline_name");
      return route.fulfill({
        json: pipeline
          ? pipelineGraph
          : { ...pipelineGraph, nodes: [app, topic, otherTopic] },
      });
    }
    if (path === "/api/pipelines") {
      return route.fulfill({ json: { pipelines: ["shop"] } });
    }
    if (path === "/api/metrics") {
      return route.fulfill({ json: [] });
    }
    if (path.startsWith("/api/node/")) {
      const id = path.replace("/api/node/", "");
      return route.fulfill({
        json: {
          node_id: id,
          node_type: id === app.id ? app.node_type : topic.node_type,
          info: [
            { name: "Partitions", value: "3", type: "basic" },
            { name: "Labels", value: { team: "checkout" }, type: "json" },
          ],
        },
      });
    }
    return route.fulfill({ status: 404 });
  });
  return { sockets };
}
