import { expect, test } from "@playwright/test";
import { mockApi, nodes, position } from "./api";

test("shows details of a clicked node", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();

  await page.mouse.click(position(nodes.app).x, position(nodes.app).y);

  await expect(page.getByText("app - Details")).toBeVisible();
  await expect(page.getByText("Partitions")).toBeVisible();
  await expect(page.getByText("checkout")).toBeVisible();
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
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(() => sockets.length).toBeGreaterThan(0);

  const icon = page.waitForResponse("**/state-error.svg");
  for (const socket of sockets) {
    socket.send(
      JSON.stringify({ id: nodes.app.id, state: "Failed", replicas: [0, 1] })
    );
  }

  expect((await icon).ok()).toBe(true);
});
