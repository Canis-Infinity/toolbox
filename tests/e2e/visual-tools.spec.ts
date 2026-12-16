import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/tool-usage", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"total":0,"tools":[]}',
    })
  );
});

async function expectDownloadToast(page: Page) {
  await expect(page.locator('[data-slot="toast-title"]')).toHaveText(
    /已開始下載|Download started/,
  );
}

test("code download reports a failed start and a successful retry", async ({
  page,
}) => {
  await page.goto("/tools/json-formatter");
  await page.locator("#tool-input").fill('{"ok":true}');
  await page.getByRole("button", { name: /^(格式化|Format)$/ }).click();
  const button = page.getByRole("button", { name: /^(下載|Download)$/ });
  await page.evaluate(() => {
    const original = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      HTMLAnchorElement.prototype.click = original;
      throw new Error("Download unavailable");
    };
  });
  await button.click();
  await expect(
    page.getByText(/無法開始下載|Could not start the download/),
  ).toBeVisible();
  await expect(page.getByText(/已開始下載|Download started/)).toHaveCount(0);
  const download = page.waitForEvent("download");
  await button.click();
  expect((await download).suggestedFilename()).toBe("json-formatter.json");
  await expect(page.getByText(/已開始下載|Download started/)).toBeVisible();
});

test("PNG download stays busy during encoding and reports an encoding failure", async ({
  page,
}) => {
  await page.goto("/tools/svg-editor");
  await page.getByRole("button", { name: /範例|Example/ }).click();
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      document.addEventListener("fail-encoding", () => callback(null), {
        once: true,
      });
      document.body.dataset.encoding = "started";
    };
  });
  const download = page.getByRole("button", { name: /下載 PNG|Download PNG/ });
  await download.click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-encoding",
    "started",
  );
  await expect(download.locator('[data-slot="spinner"]')).toBeVisible();
  await expect(download).toBeDisabled();
  await expect(page.locator('[data-slot="toast-title"]')).toHaveCount(0);
  await page.evaluate(() => document.dispatchEvent(new Event("fail-encoding")));
  await expect(
    page.getByText(/無法開始下載|Could not start the download/),
  ).toBeVisible();
  await expect(download).toBeEnabled();
  await expect(download.locator('[data-slot="spinner"]')).toHaveCount(0);
  await expect(page.getByText(/已開始下載|Download started/)).toHaveCount(0);
});

test("Dice file upload supports dropping, rejecting and removing files", async ({
  page,
}) => {
  await page.goto("/tools/image-converter");
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(
        ['<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'],
        "LOGO.SVG",
        { type: "image/svg+xml" }
      )
    );
    return data;
  });
  await page
    .locator('[data-slot="file-upload-dropzone"]')
    .dispatchEvent("drop", { dataTransfer: transfer });
  await expect(page.locator('[data-slot="file-upload-item"]')).toHaveCount(1);
  await page
    .getByRole("button", { name: /移除 LOGO.SVG|Remove LOGO.SVG/ })
    .click();
  await expect(page.locator('[data-slot="file-upload-item"]')).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles({
    name: "bad.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("invalid"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: /不支援|not supported/ })
  ).toBeVisible();
  await expect(page.locator('[data-slot="file-upload-item"]')).toHaveCount(0);
});

test("PDF detects encryption and prompts only when needed", async ({
  page,
}) => {
  await page.goto("/tools/pdf-reorder");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .locator('input[type="file"]')
    .setInputFiles("tests/fixtures/locked.pdf");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await dialog.getByLabel(/PDF 密碼|PDF password/).fill("wrong");
  await dialog.getByRole("button", { name: /解鎖|Unlock/ }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel(/PDF 密碼|PDF password/).fill("test-password");
  await dialog.getByRole("button", { name: /解鎖|Unlock/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("pdf-page-card")).toHaveCount(3);
  await page.getByRole("button", { name: /往前移 2|Move earlier 2/ }).click();
  await expect(page.getByTestId("pdf-page-card").first()).toContainText(
    /第 2 頁|Page 2/
  );
  await page
    .getByRole("button", { name: /旋轉 1|Rotate 1/, exact: true })
    .click();
  await page.goto("/tools/pdf-split");
  await page
    .locator('input[type="file"]')
    .setInputFiles("tests/fixtures/pages.pdf");
  await expect(page.getByTestId("pdf-page-card")).toHaveCount(3);
  await page
    .getByRole("button", { name: /在第 1 頁後分割|Split after page 1/ })
    .click();
  await expect(
    page.getByRole("button", { name: /在第 1 頁後分割|Split after page 1/ })
  ).toHaveAttribute("aria-pressed", "true");
});

test("saved dark theme hydrates without resetting the workbench", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/tools/json-formatter");
  await page.getByRole("button", { name: /範例|Example/ }).click();
  await expect(page.locator("#tool-input")).not.toHaveValue("");
  await page.getByRole("tab", { name: /可視化|^Graph$/ }).click();
  await expect(page.locator("[data-node-id]")).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("JSON graph updates, collapses and displays syntax errors", async ({
  page,
}) => {
  await page.goto("/tools/json-formatter");
  await page
    .getByLabel(/輸入|^Input$/)
    .fill('{"fruits":[{"name":"Apple","details":{"season":"Fall"}}]}');
  await page.getByRole("tab", { name: /可視化|^Graph$/ }).click();
  await expect(page.locator("[data-node-id]")).toHaveCount(4);
  await page
    .getByRole("button", { name: /收合 fruits|Collapse fruits/ })
    .click();
  await expect(page.locator("[data-node-id]")).toHaveCount(1);
  await page.getByRole("button", { name: /展開 fruits|Expand fruits/ }).click();
  await expect(page.locator("[data-node-id]")).toHaveCount(4);
  await page.getByRole("button", { name: /符合畫面|Fit view/ }).click();
  await page.getByLabel(/輸入|^Input$/).fill("{bad}");
  await expect(
    page.getByRole("alert").filter({ hasText: /無法產生|Unable to generate/ })
  ).toBeVisible();
  await expect(page.locator("[data-node-id]")).toHaveCount(0);
  const graphTab = page.getByRole("tab", { name: /可視化|^Graph$/ });
  await graphTab.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tab", { name: /文字|^Text$/ })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
});

test("clear cancels pending formatting and permits an immediate retry", async ({
  page,
}) => {
  await page.goto("/tools/code-formatter");
  const input = page.getByRole("textbox", { name: /輸入|Input/i });
  const format = page.getByRole("button", { name: /^(格式化|Format)$/ });
  await input.fill("const oldValue=1");
  let resume!: () => void;
  const ready = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/*.js*", async (route) => {
    await ready;
    await route.continue();
  });
  try {
    await format.click();
    await expect(format.locator('[data-slot="spinner"]')).toBeVisible();
    await page.getByRole("button", { name: /^(清除|Clear)$/ }).click();
    await expect(format.locator('[data-slot="spinner"]')).toHaveCount(0);
    await expect(input).toHaveValue("");
    await input.fill("const newValue=2");
    await format.click();
  } finally {
    resume();
  }
  const output = page.getByLabel(/javascript output/i);
  await expect(output).toContainText("const newValue = 2;");
  await expect(output).not.toContainText("oldValue");
  const keyword = output.locator(".hljs-keyword").first();
  await expect(keyword).toHaveText("const");
  expect(await keyword.evaluate((el) => getComputedStyle(el).color)).not.toBe(
    await output.evaluate((el) => getComputedStyle(el).color),
  );
});

for (const slug of ["document-converter", "pdf-reorder"]) {
  test(`clear interrupts ${slug} and removes pending feedback`, async ({
    page,
  }) => {
    await page.goto(`/tools/${slug}`);
    await page.evaluate(() => {
      const original = window.fetch;
      window.fetch = (url, init) => {
        if (url !== "/api/file-tools") return original(url, init);
        document.body.dataset.conversion = "started";
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            document.body.dataset.conversion = "aborted";
            reject(new DOMException("Cancelled", "AbortError"));
          });
        });
      };
    });
    const file = page.locator('input[type="file"]');
    if (slug === "pdf-reorder") {
      await file.setInputFiles("tests/fixtures/pages.pdf");
      await expect(page.getByTestId("pdf-page-card")).toHaveCount(3);
    } else {
      await file.setInputFiles({
        name: "report.xlsx",
        mimeType: "application/octet-stream",
        buffer: Buffer.from("test"),
      });
    }
    await page
      .getByRole("button", {
        name: /開始處理|^Convert$|完成並產生檔案|Finish and create file/,
      })
      .click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-conversion",
      "started",
    );
    await page.getByRole("button", { name: /^(清除|Clear)$/ }).click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-conversion",
      "aborted",
    );
    await expect(page.locator('button [data-slot="spinner"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="file-upload-item"]')).toHaveCount(0);
    await expect(page.getByTestId("pdf-page-card")).toHaveCount(0);
  });
}

test("code formatter shows a spinner while loading and reports copy results", async ({
  page,
}) => {
  await page.goto("/tools/code-formatter");
  await page.getByRole("button", { name: /範例|Example/ }).click();
  const format = page.getByRole("button", { name: /^(格式化|Format)$/ });
  let resume!: () => void;
  const ready = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/*.js*", async (route) => {
    await ready;
    await route.continue();
  });
  await format.click();
  const spinner = format.locator('[data-slot="spinner"]');
  try {
    await expect(spinner).toBeVisible();
    await expect(format).toBeDisabled();
  } finally {
    resume();
  }
  await expect(spinner).toHaveCount(0, { timeout: 30000 });
  const copy = page.getByRole("button", { name: /^(複製|Copy)$/ });
  const code = page.getByLabel(/javascript output/i).locator("code");
  await expect(code.locator(".hljs-keyword").first()).toBeVisible();
  await page.evaluate(() => {
    let copied = false;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(text: string) {
          if (copied || !text) throw new Error("Denied");
          document.body.dataset.copied = text;
          copied = true;
        },
      },
    });
  });
  await copy.click();
  await expect(copy.locator('[data-slot="spinner"]')).toBeVisible();
  await expect(
    page.getByText(/已複製到剪貼簿|Copied to clipboard/),
  ).toBeVisible();
  expect(await page.locator("body").getAttribute("data-copied")).toBe(
    await code.textContent(),
  );
  await copy.click();
  await expect(page.getByText(/複製失敗|Copy failed/)).toBeVisible();
});

test("file converters fill the available width", async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 1920, height: 1080 });
  for (const kind of ["image", "document", "video"]) {
    await page.goto(`/tools/${kind}-converter`);
    const workspace = page.locator("section").filter({ has: page.locator("header h1") }).last();
    await expect(workspace).toBeVisible();
    const footer = await page.locator("footer").boundingBox();
    expect((await workspace.boundingBox())?.width).toBe(footer?.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("DBML diagram resolves sample and clears stale graph on errors", async ({
  page,
}) => {
  await page.goto("/tools/db-diagram");
  const generate = page.getByRole("button", { name: /生成關聯圖|Generate diagram/ });
  await expect(generate).toBeDisabled();
  await page.getByRole("button", { name: /範例|Example/ }).click();
  await expect(generate).toBeEnabled();
  await expect(page.locator("[data-node-id]")).toHaveCount(0);
  await generate.click();
  await expect(generate.locator('[data-slot="spinner"]')).toBeVisible();
  await expect(page.locator("[data-node-id]")).toHaveCount(4, {
    timeout: 60000,
  });
  await expect(page.getByTestId("diagram-edge")).toHaveCount(3);
  await page.getByRole("button", { name: /符合畫面|Fit view/ }).click();
  const input = page.getByLabel("DBML", { exact: true });
  await input.fill(readFileSync("tests/forum.dbml", "utf8"));
  await expect(page.locator("[data-node-id]")).toHaveCount(0);
  await generate.click();
  await expect(page.locator("[data-node-id]")).toHaveCount(3);
  await expect(page.getByTestId("diagram-edge")).toHaveCount(3);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /下載 DBML|Download DBML/ }).click();
  expect((await download).suggestedFilename()).toBe("schema.dbml");
  await expectDownloadToast(page);
  await input.fill("Table broken {");
  await expect(page.getByRole("alert").filter({ hasText: /無法產生|Unable to generate/ })).toHaveCount(0);
  await generate.click();
  await expect(
    page.getByRole("alert").filter({ hasText: /無法產生|Unable to generate/ })
  ).toBeVisible();
  await expect(page.locator("[data-node-id]")).toHaveCount(0);
});

test("SVG previews, optimizes, exports React and renders PNG", async ({
  page,
}) => {
  await page.goto("/tools/svg-editor");
  await expect(page.getByRole("heading", { name: /^(輸出結果|Output)$/ })).toBeVisible();
  await page.getByRole("button", { name: /範例|Example/ }).click();
  await expect(page.getByRole("img", { name: /預覽|Preview/ })).toBeVisible();
  await page.getByRole("button", { name: /^最佳化$|^Optimize$/ }).click();
  await expect(page.getByText(/bytes \(/)).toBeVisible();
  await page.getByRole("button", { name: "React", exact: true }).click();
  const jsx = page.getByLabel("jsx output");
  await expect(jsx).toContainText("export default function SvgIcon");
  await expect(jsx.locator(".hljs-keyword").first()).toBeVisible();
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /下載 PNG|Download PNG/ }).click();
  expect((await download).suggestedFilename()).toBe("image.png");
  await expectDownloadToast(page);
});

test("image conversion runs locally and returns a download", async ({
  page,
}) => {
  await page.goto("/tools/image-converter");
  await page.locator('input[type="file"]').setInputFiles({
    name: "sample.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="red"/></svg>'
    ),
  });
  await page.getByRole("button", { name: /開始處理|^Convert$/ }).click();
  await expect(
    page.locator('[data-slot="attachment"][data-state="done"]')
  ).toBeVisible();
  const result = page.locator('[data-slot="attachment"]');
  expect((await result.boundingBox())!.height).toBeLessThan(100);
  await result
    .getByRole("button", {
      name: /^(轉換預覽|Converted preview)$/,
      exact: true,
    })
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("img", { name: /轉換預覽|Converted preview/ })
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const download = page.waitForEvent("download");
  const downloadButton = page.getByRole("button", {
    name: /下載結果|Download result/,
  });
  await downloadButton.click();
  await expect(downloadButton.locator('[data-slot="spinner"]')).toBeVisible();
  expect((await download).suggestedFilename()).toBe("sample.png");
  await expect(downloadButton).toBeEnabled();
  await expectDownloadToast(page);
});

test("sharing debugger renders metadata, warnings and redirects", async ({
  page,
}) => {
  await page.route("**/api/sharing-debugger", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        fetchedAt: "2026-12-12T04:00:00Z",
        status: 200,
        finalUrl: "https://example.com/",
        canonical: "https://example.com/",
        redirects: [
          { url: "http://example.com/", status: 301 },
          { url: "https://example.com/", status: 200 },
        ],
        tags: [{ name: "og:title", content: "Sample page" }],
        missing: ["og:image"],
        duplicates: [],
        preview: {
          title: "Sample page",
          description: "Example description",
          image: "https://example.com/preview.png",
          site: "example.com",
        },
        twitter: {
          title: "Sample Twitter",
          description: "Example description",
          image: null,
          card: "summary",
        },
      }),
    })
  );
  await page.route("https://example.com/preview.png", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH1sAAAAASUVORK5CYII=",
        "base64"
      ),
    })
  );
  await page.goto("/tools/sharing-debugger");
  await page.getByLabel(/網站網址|Website URL/).fill("example.com");
  await page.getByRole("button", { name: /^偵錯$|^Debug$/ }).click();
  await expect(
    page.getByRole("heading", { name: "Sample page" })
  ).toBeVisible();
  await expect(page.getByText("301", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Sample page", exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: /隱藏圖片|Hide images/ }).click();
  await expect(
    page.getByRole("img", { name: "Sample page", exact: true })
  ).toHaveCount(0);
  await expect(
    page.getByText(/缺少 Open Graph|Missing required Open Graph/)
  ).toContainText("og:image");
});

test("file tools use Base Select formats and a dedicated PDF organizer", async ({
  page,
}) => {
  await page.goto("/tools/document-converter");
  await page.locator('input[type="file"]').setInputFiles({
    name: "report.xlsx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("placeholder"),
  });
  const format = page.getByRole("combobox", { name: /輸出格式|Output format/ });
  await expect(format).toContainText("PDF");
  await format.click();
  await expect(page.getByRole("option")).toHaveText(["PDF", "ODS", "CSV"]);
  await page.getByRole("option", { name: "CSV", exact: true }).click();
  await expect(format).toContainText("CSV");
  await page.goto("/tools/video-converter");
  await expect(
    page.getByRole("combobox", { name: /輸出格式|Output format/ })
  ).toContainText("MP4");
  await page.goto("/tools/pdf-reorder");
  await expect(
    page.getByRole("button", { name: /完成並產生檔案|Finish and create file/ })
  ).toBeDisabled();
  await page
    .locator('input[type="file"]')
    .setInputFiles("tests/fixtures/pages.pdf");
  await expect(page.getByTestId("pdf-page-card")).toHaveCount(3);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator("canvas").first().scrollIntoViewIfNeeded();
  await expect(page.locator("canvas").first()).toHaveAttribute(
    "width",
    /[1-9]\d*/
  );
});

test("PDF long filenames fit and drag handles reorder pages", async ({
  page,
  isMobile,
}) => {
  const { readFile } = await import("node:fs/promises");
  await page.goto("/tools/pdf-reorder");
  await page.locator('input[type="file"]').setInputFiles({
    name: "融6-1C就學貸款緩繳本金及還款期間延長申請暨切結書(1130401修訂)_非常長的檔名測試.pdf",
    mimeType: "application/pdf",
    buffer: await readFile("tests/fixtures/pages.pdf"),
  });
  const cards = page.getByTestId("pdf-page-card");
  await expect(cards).toHaveCount(3);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  const handle = page.getByRole("button", {
    name: /拖曳第 1 個項目|Drag item 1/,
    exact: true,
  });
  if (isMobile) {
    await handle.scrollIntoViewIfNeeded();
    await handle.focus();
    await page.keyboard.press("Space");
    await expect(page.getByText(/移動第 1 個項目|Moving item 1/)).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("[role=status]")).toContainText(
      /over droppable area .*:2/
    );
    await page.keyboard.press("Space");
  } else {
    await handle.scrollIntoViewIfNeeded();
    const source = await handle.boundingBox();
    const destination = await cards.nth(1).boundingBox();
    if (!source || !destination) throw new Error("Missing drag target");
    await page.mouse.move(
      source.x + source.width / 2,
      source.y + source.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      source.x + source.width / 2 + 10,
      source.y + source.height / 2,
      { steps: 3 }
    );
    await page.mouse.move(
      destination.x + destination.width / 2,
      destination.y + destination.height / 2,
      { steps: 15 }
    );
    await expect(page.getByText(/移動第 1 個項目|Moving item 1/)).toBeVisible();
    await page.mouse.up();
  }
  await expect(cards.first()).toContainText(/第 2 頁|Page 2/);
  await page.getByRole("button", { name: /清單檢視|List view/ }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});

test("image exports ICO and BMP without uploading", async ({ page }) => {
  let uploaded = false;
  page.on("request", (request) => {
    if (request.url().includes("/api/file-tools")) uploaded = true;
  });
  await page.goto("/tools/image-converter");
  await page.locator('input[type="file"]').setInputFiles({
    name: "icon.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="24"><rect width="32" height="24" fill="red"/></svg>'
    ),
  });
  for (const format of ["ICO", "BMP"]) {
    await page
      .getByRole("combobox", { name: /輸出格式|Output format/ })
      .click();
    await page.getByRole("option", { name: format, exact: true }).click();
    await page.getByRole("button", { name: /開始處理|^Convert$/ }).click();
    await expect(
      page.locator('[data-slot="attachment"][data-state="done"]')
    ).toBeVisible();
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: /下載結果|Download result/ })
      .click();
    expect((await download).suggestedFilename()).toBe(
      `icon.${format.toLowerCase()}`
    );
  }
  expect(uploaded).toBe(false);
});

test("PDF password cancellation allows selecting a different file", async ({
  page,
}) => {
  await page.goto("/tools/pdf-reorder");
  await page
    .locator('input[type="file"]')
    .setInputFiles("tests/fixtures/locked.pdf");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /取消|Cancel/ })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator('[data-slot="file-upload-trigger"]')).toBeEnabled();
  await page
    .locator('input[type="file"]')
    .setInputFiles("tests/fixtures/pages.pdf");
  await expect(page.getByTestId("pdf-page-card")).toHaveCount(3);
});

test("PDF has a dedicated category and separate action pages", async ({
  page,
}) => {
  await page.goto("/tools/pdf-tools");
  await expect(page).toHaveURL(/\/categories\/pdf$/);
  for (const action of ["merge", "split", "extract", "reorder", "decrypt"]) {
    await expect(
      page.locator(`main a[href="/tools/pdf-${action}"]`)
    ).toHaveCount(1);
    await page.goto(`/tools/pdf-${action}`);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.getByRole("tab", { name: /合併|分割|解密/ })).toHaveCount(
      0
    );
    await expect(page.locator('input[type="file"]')).toHaveAttribute(
      "accept",
      ".pdf"
    );
    await page.goto("/categories/pdf");
  }
});
