import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { mockApi, nodes } from "./api";

const card = (page: Page, label: string) =>
  page.getByTestId("graph-node").filter({
    has: page.getByText(label, { exact: true }),
  });

const details = (page: Page) => page.getByTestId("details");
const pipelineSelect = (page: Page) => page.getByTestId("pipeline-select");

test("shows details of a clicked node", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await card(page, "app").click();

  await expect(details(page)).toContainText("app");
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

test("doesn't move the JSON when its copy button appears", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?focus-node=orders");
  const labels = details(page).getByTestId("node-info");
  const row = page.getByTestId("json-row").filter({ hasText: "checkout" });
  await expect(row).toBeVisible();
  await details(page).evaluate((element) =>
    Promise.all(
      element.getAnimations({ subtree: true }).map(({ finished }) => finished)
    )
  );
  const before = [await labels.boundingBox(), await row.boundingBox()];

  await row.hover();
  await expect(row.getByLabel("Copy value")).toHaveCSS("opacity", "1");
  expect([await labels.boundingBox(), await row.boundingBox()]).toEqual(before);
});

test("switches to a pipeline", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await pipelineSelect(page).click();
  const graph = page.waitForResponse("**/api/graph?pipeline_name=shop");
  await page.getByRole("option", { name: "shop" }).click();
  await graph;

  await expect(page).toHaveURL("/?pipeline=shop");
  await expect(pipelineSelect(page)).toContainText("shop");
});

test("opens a pipeline and node from the URL", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?pipeline=shop&focus-node=orders");

  await expect(pipelineSelect(page)).toContainText("shop");
  await expect(details(page)).toContainText("orders");
});

test("finds a node through the search", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByTestId("node-select").getByRole("combobox").fill("pay");
  await page.getByTestId("node-option").filter({ hasText: "payments" }).click();

  await expect(page).toHaveURL("/?focus-node=payments");
  await expect(details(page)).toContainText("payments");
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
  await expect(details(page)).toContainText("app");
});

const brightness = (page: Page) =>
  page.evaluate(() => {
    const [red] = getComputedStyle(document.body).backgroundColor
      .match(/\d+/g)!.map(Number);
    return red < 64 ? "dark" : red > 192 ? "light" : "unclear";
  });

const countDrawnPixels = (page: Page) =>
  page.getByTestId("graph-canvas").evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext("2d")!
      .getImageData(0, 0, canvas.width, canvas.height);
    return data.filter((value, index) => index % 4 === 3 && value > 0).length;
  });

test("shows the graph on a dark page with a dark system theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await mockApi(page);
  await page.goto("/");

  await expect(card(page, "app")).toBeVisible();
  expect(await brightness(page)).toBe("dark");
  await expect(page.locator(".react-flow"))
    .toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);
});

test("keeps the chosen theme after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await mockApi(page);
  await page.goto("/");
  expect(await brightness(page)).toBe("light");

  await page.getByTestId("settings-button").click();
  await page.getByText("Dark", { exact: true }).click();
  await expect.poll(() => brightness(page)).toBe("dark");
  await page.reload();
  await expect.poll(() => brightness(page)).toBe("dark");
});

test("shows the whole graph next to the details", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await mockApi(page);
  await page.goto("/?focus-node=orders");
  const panel = (await details(page).boundingBox())!;

  await page.getByLabel("Show whole graph").click();
  await expect.poll(async () => {
    const boxes = await Promise.all(
      ["app", "orders", "payments"].map((label) =>
        card(page, label).boundingBox()
      )
    );
    return Math.max(...boxes.map((box) => box ? box.x + box.width : Infinity));
  }).toBeLessThan(panel.x);
});

test("fits on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  await page.goto("/?focus-node=orders");

  await expect(details(page)).toBeInViewport({ ratio: 1 });
  await expect(card(page, "orders")).toBeInViewport({ ratio: 1 });
  for (const id of ["pipeline-select", "node-select", "settings-button"]) {
    await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
  }
  const panel = (await details(page).boundingBox())!;
  await expect.poll(async () => {
    const { y, height } = (await card(page, "orders").boundingBox())!;
    return y + height;
  }).toBeLessThan(panel.y);
});

test("fits the settings on a very narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await mockApi(page);
  await page.goto("/");
  await page.getByTestId("settings-button").click();

  const popup = page.getByRole("dialog", { name: "Settings" });
  await expect(popup.getByTestId("animate")).toBeInViewport({ ratio: 1 });
  expect(
    await popup.evaluate(({ scrollWidth, clientWidth }) =>
      scrollWidth - clientWidth
    )
  ).toBe(0);
});
