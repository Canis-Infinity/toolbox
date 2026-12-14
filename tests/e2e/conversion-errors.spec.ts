import { expect, test } from "@playwright/test";
for (const locale of ["zh-TW", "en"]) {
  test(`conversion failures use ${locale} notifications`, async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: "toolbox-locale", value: locale, domain: "127.0.0.1", path: "/" },
    ]);
    await page.route("**/api/file-tools", (route) =>
      route.fulfill({
        status: 400,
        json: { code: "noVideo", error: "The source has no video stream." },
      })
    );
    await page.goto("/tools/video-converter");
    await page
      .locator('input[type="file"]')
      .setInputFiles({
        name: "sample.m4a",
        mimeType: "audio/mp4",
        buffer: Buffer.from("test"),
      });
    await page
      .getByRole("button", {
        name: locale === "zh-TW" ? "開始處理" : "Convert",
        exact: true,
      })
      .click();
    const notification = page.locator('[data-slot="toast"]');
    await expect(notification).toBeVisible();
    await expect(notification).toContainText(
      locale === "zh-TW" ? "來源檔案沒有影像" : "video"
    );
    await expect(page.locator("main [role=alert]")).toHaveCount(0);
  });
}
