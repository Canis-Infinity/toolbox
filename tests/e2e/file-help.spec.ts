import { expect, test } from "@playwright/test";
for (const slug of [
  "image-converter",
  "document-converter",
  "video-converter",
  "pdf-merge",
]) {
  test(`${slug} format help expands and collapses with keyboard`, async ({
    page,
  }) => {
    await page.goto(`/tools/${slug}`);
    const help = page.getByRole("complementary", { name: "格式與使用資訊" });
    const trigger = help.getByRole("button", { name: "格式與使用資訊" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(help.getByRole("list")).toBeVisible();
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(help.getByRole("list")).not.toBeVisible();
  });
}

test("all tools groups categories and opens only one group at a time", async ({
  page,
}) => {
  await page.goto("/tools");
  const main = page.getByRole("main").last();
  const json = main.getByRole("button", { name: /^JSON 工具/ });
  const pdf = main.getByRole("button", { name: /^PDF 工具/ });
  await expect(json).toHaveAttribute("aria-expanded", "false");
  await json.click();
  await expect(main.getByRole("link", { name: /JSON 格式化/ })).toBeVisible();
  await pdf.click();
  await expect(json).toHaveAttribute("aria-expanded", "false");
  await expect(main.getByRole("link", { name: /JSON 格式化/ })).not.toBeVisible();
  await expect(main.getByRole("link", { name: /合併 PDF/ })).toBeVisible();
  await expect(main.locator('a[href="/tools/pdf-merge"]')).toHaveCount(1);
  await pdf.click();
  await expect(main.getByRole("link", { name: /合併 PDF/ })).not.toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});

test("homepage introduces tools with only one content link", async ({
  page,
}) => {
  await page.goto("/");
  const main = page.getByRole("main").last();
  await expect(main.getByRole("link")).toHaveCount(1);
  await expect(main.getByRole("link", { name: "開始使用" })).toHaveAttribute(
    "href",
    "/tools"
  );
  await expect(
    main.getByRole("heading", { name: "清楚知道資料在哪裡處理" })
  ).toBeVisible();
  await expect(
    main.getByRole("heading", { name: "三個步驟，完成手上的工作" })
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});
