import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { mockApi, nodes } from "./api";

const card = (page: Page, label: string) =>
  page.getByTestId("graph-node").filter({
    has: page.getByText(label, { exact: true }),
  });

test("shows details of a clicked node", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await card(page, "app").click();

  await expect(page.getByText("app - Details")).toBeVisible();
  await expect(page.getByText("Partitions")).toBeVisible();
  await expect(page.getByText("checkout")).toBeVisible();
});

test("fits the metrics of a node with a short name", async ({ page }) => {
  await mockApi(page);
  await page.route("**/api/metrics", (route) =>
    route.fulfill({
      json: [{
        node_id: nodes.app.id,
        replicas: 10,
        replicas_available: 10,
        consumer_read_rate: 40,
        consumer_lag: 15_200,
      }],
    }));
  await page.goto("/");

  const metrics = card(page, "app").getByText("10/10 replicas").locator(
    "../.."
  );
  await expect(metrics).toContainText("lag 15,200");
  expect(
    await metrics.evaluate((element) =>
      element.scrollWidth <= element.clientWidth
    )
  ).toBe(true);
});

test("switches to a pipeline", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByTestId("pipeline-current").hover();
  const graph = page.waitForResponse("**/api/graph?pipeline_name=shop");
  await page.getByText("shop", { exact: true }).click();
  await graph;

  await expect(page).toHaveURL("/?pipeline=shop");
  await expect(page.getByTestId("pipeline-current")).toHaveText("shop");
});

test("opens a pipeline and node from the URL", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?pipeline=shop&focus-node=orders");

  await expect(page.getByTestId("pipeline-current")).toHaveText("shop");
  await expect(page.getByText("orders - Details")).toBeVisible();
});

test("finds a node through the search", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByRole("combobox").fill("pay");
  await page.getByTestId("node-option").filter({ hasText: "payments" }).click();

  await expect(page).toHaveURL("/?focus-node=payments");
  await expect(page.getByText("payments - Details")).toBeVisible();
});

test("updates the graph when an app fails", async ({ page }) => {
  const { sockets } = await mockApi(page);
  await page.goto("/");
  await expect.poll(() => sockets.length).toBeGreaterThan(0);

  for (const socket of sockets) {
    socket.send(
      JSON.stringify({ id: nodes.app.id, state: "Failed", replicas: [0, 1] })
    );
  }

  await expect(card(page, "app")).toHaveAttribute("data-status", "failed");
});

test("shows the full name of a node in the overview", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(card(page, "app")).toBeVisible();
  const { x, y } = (await card(page, "app").boundingBox())!;

  await page.mouse.move(x + 20, y + 20);
  await page.mouse.wheel(0, 1500);
  await expect(card(page, "app")).toHaveCount(0);
  await page.mouse.move(x + 21, y + 20);
  await expect(page.getByTestId("graph-tooltip")).toContainText("app");

  await page.mouse.click(x + 21, y + 20);
  await expect(page.getByText("app - Details")).toBeVisible();
});

test("keeps the graph visible with a dark system theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await mockApi(page);
  await page.goto("/");

  await expect(card(page, "app")).toBeVisible();
  await expect(page.getByTestId("graph-canvas").locator("~ .react-flow"))
    .toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});
