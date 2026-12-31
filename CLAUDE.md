# CLAUDE.md

kajitack.com のソース。Astro で静的 HTML を作り、`main` に入ると Cloudflare Workers に自動で公開される。

このリポジトリは公開なので、下書きや非公開のメモを入れない。

## コマンド

```bash
pnpm dev          # http://localhost:4321
pnpm check        # 型とコードと CSS の検査
pnpm build        # dist/ を作る
pnpm test:visual  # ブラウザでの確認（ビルドも行う）
pnpm og:generate  # tools/og/template.html から og.png を作る
```

## 守ること

- React などの UI フレームワークを入れない。依存を足す前に相談する
- JavaScript が無くても全部読めるようにする
- CSS は `src/styles/` の、`site.css` が層を割り当てたファイルに書く
- 色は `tokens/` の名前で書く。見た目の決まりの元は `valbeat/website-studio` の `design-system/`
- 日本語の1段落は、ソースでも改行せずに書く。改行すると、表示に余分な空白が入る
- 「・」の前後に空白を入れない
- コミットと PR には変えた事だけを書く。意図と理由は書かない
- コードにも設定にもコメントを書かない。残すのは、Dependabot が読むアクションの版（`# v1.2.3`）だけ。コードだけでは分からない事は `valbeat/website-studio` の `code-notes.md` に書く

## 忘れやすい作業

- 馬の静止画を出し分ける条件は、`HorseStage.astro` と `src/styles/layout/stage.css` の両方を直す
- `cameras.ts` の `NEAR_REACH` と `stage.css` の `--reach`、`photos.ts` の幅と高さの上限と CSS の `--measure-tall` と `--photo-height` は、同じ値にする
- 記事の新着の一覧（`[feed].xml.ts`）の id は、公開したあとに変えない
- 記事のほかにページを足した時は `src/pages/sitemap.xml.ts` にも足す
- 記事は `src/content/posts/<名前>/index.md` に置く。名前がそのまま住所になる。書きかけは置かない
- 記事で X のポストを見せる時は、ポストへのリンクだけの段落を書く。リンクの文字は、表示できない時に残る
- 記事の写真は `![代わりの文](./images/名前.jpg "一言")` と書く。続けて書くと横に並び、空の行で分けると1枚ずつ中央に出る
- Zenn と Qiita は `src/data/timeline.json` に手で足す。note はビルドの時に取るので足さない
- 登壇は終わった物だけを `src/data/talks.json` に手で足す。日付は話した日にする

## 見た目の比較画像

手元で `--update-snapshots` を使わない。書体の描き方が CI と違い、全部の画像が変わる。更新は PR のブランチを指定して CI で行う。

```bash
gh workflow run "Update Visual Snapshots" --ref <PRのブランチ>
```

## このファイルに書くこと

読まないと間違える事だけを書く。コードや設定を読めば分かる事、理由、過去の経緯は書かない。
