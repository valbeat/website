// 記事の中の X のポスト。X にはつながず、代わりのスクリプトで、呼び方と替わり方を確かめる。
import { type Page, expect, test } from "@playwright/test";

test.use({
  baseURL: "http://localhost:8001",
  colorScheme: "light",
  contextOptions: { reducedMotion: "reduce" },
});

const ARTICLE = "/posts/sample-article/";
const SCRIPT = "https://platform.x.com/widgets.js";

/** 頼まれた内容をそのまま書いた箱を出す。exists が false の時は、消えたポストのように何も出さない */
const widgets = (exists: boolean) => `
  const x = { widgets: { async createTweet(id, target, options) {
    if (!${exists}) return undefined;
    const el = document.createElement("div");
    el.className = "twitter-tweet";
    el.textContent = JSON.stringify({ id, ...options });
    target.append(el);
    return el;
  } } };
  for (const f of window.twttr._e) f(x);
`;

async function serve(page: Page, exists = true) {
  let count = 0;
  await page.route(SCRIPT, (route) => {
    count++;
    return route.fulfill({ contentType: "text/javascript", body: widgets(exists) });
  });
  return () => count;
}

const link = (page: Page) => page.getByRole("link", { name: "見本のポスト" });
const post = (page: Page) => page.locator(".kj-x-post .twitter-tweet");

test("近づくと、リンクだけの段落が公式の表示に替わる", async ({ page }) => {
  const count = await serve(page);
  await page.goto(ARTICLE);
  await link(page).scrollIntoViewIfNeeded();
  await expect(post(page)).toHaveCount(1);
  expect(JSON.parse((await post(page).textContent()) ?? "")).toEqual({
    id: "1234567890",
    theme: "light",
    lang: "ja",
    conversation: "none",
    dnt: true,
  });
  await expect(link(page)).toBeHidden();
  await expect(page.getByRole("link", { name: "ポスト", exact: true })).toBeVisible();
  expect(count()).toBe(1);
});

test("明暗を替えると、ポストの明暗も替わる", async ({ page }) => {
  await serve(page);
  await page.goto(ARTICLE);
  await link(page).scrollIntoViewIfNeeded();
  await expect(post(page)).toContainText('"theme":"light"');
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(post(page)).toContainText('"theme":"dark"');
  await expect(post(page)).toHaveCount(1);
});

test("ポストが消えている時は、リンクのまま残る", async ({ page }) => {
  const count = await serve(page, false);
  await page.goto(ARTICLE);
  await link(page).scrollIntoViewIfNeeded();
  await expect.poll(count).toBe(1);
  await expect(link(page)).toBeVisible();
  await expect(post(page)).toHaveCount(0);
});

test("X を読み込めない時は、リンクのまま残る", async ({ page }) => {
  const failed = page.waitForEvent("requestfailed", (request) => request.url() === SCRIPT);
  await page.goto(ARTICLE);
  await link(page).scrollIntoViewIfNeeded();
  await failed;
  await expect(link(page)).toBeVisible();
});

test("最初のポストの前に、送られる情報と止め方の説明が1つ出る", async ({ page }, testInfo) => {
  await serve(page);
  await page.goto(ARTICLE);
  const notice = page.locator(".kj-x-notice");
  await expect(notice).toHaveCount(1);
  const summary = notice.getByText("ポストの表示で、Xに閲覧の情報が送られます");
  await expect(summary).toBeVisible();
  const settings = notice.getByRole("link", { name: "Xの設定" });
  await expect(settings).toBeHidden();
  await summary.click();
  await expect(settings).toBeVisible();
  await expect(settings).toHaveAttribute("href", "https://help.x.com/ja/personalization-data-settings");

  // 説明を押すと最初のポストにも近づくので、リンクはもう公式の表示に替わっている
  await expect(post(page)).toHaveCount(1);
  const above = await notice.evaluate(
    (el) => el.getBoundingClientRect().bottom <= document.querySelector(".kj-x-post")!.getBoundingClientRect().top,
  );
  expect(above).toBe(true);
  await notice.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `current-screenshots/x-notice-${testInfo.project.name}.png` });
});

test("ポストの無いページでは、X につながない", async ({ page }) => {
  const count = await serve(page);
  await page.goto("/posts/");
  await page.waitForLoadState("networkidle");
  expect(count()).toBe(0);
  await expect(page.locator(".kj-x-notice")).toHaveCount(0);
});
