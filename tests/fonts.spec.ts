// 名前と見出しの文字が、サイトの書体（KJ Sans）だけで描かれているかの確認。
// 太さ 500 のファイルには使う文字しか入っていない。足りない文字があると、そこだけ端末の書体になる。
import { expect, test } from "@playwright/test";

test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

for (const path of ["/", "/about/", "/talks/", "/en/", "/404.html"]) {
  test(`headings use only KJ Sans: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);

    const client = await page.context().newCDPSession(page);
    await client.send("DOM.enable");
    await client.send("CSS.enable");
    const { root } = await client.send("DOM.getDocument");
    const { nodeIds } = await client.send("DOM.querySelectorAll", {
      nodeId: root.nodeId,
      selector: "h1, .kj-head",
    });
    expect(nodeIds.length).toBeGreaterThan(0);

    for (const nodeId of nodeIds) {
      const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
      expect(fonts.length).toBeGreaterThan(0);
      expect(fonts.filter((font) => !font.isCustomFont)).toEqual([]);
    }
  });
}
