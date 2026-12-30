# CLAUDE.md

kajitack.com のソース。Astro で静的 HTML を作り、`main` に入ると Cloudflare Workers に自動で公開される。

このリポジトリは公開なので、下書きや非公開のメモを入れない。

## コマンド

```bash
pnpm dev          # http://localhost:4321
pnpm check        # 型とコードと CSS の検査
pnpm build        # dist/ を作る
pnpm test:visual  # ブラウザでの確認（ビルドも行う）
pnpm og:generate  # tools/og/template.html から og.png を作る（macOS で実行）
```

## 守ること

- React などの UI フレームワークを入れない。依存を足す前に相談する
- JavaScript が無くても全部読めるようにする
- CSS は `src/styles/` の、`site.css` が層を割り当てたファイルに書く
- 色は `tokens/` の名前で書く。見た目の決まりの元は `valbeat/website-studio` の `design-system/`
- 日本語の1段落は、ソースでも改行せずに書く。改行すると、表示に余分な空白が入る
- 「・」の前後に空白を入れない
- コミットと PR には変えた事だけを書く。意図と理由は書かない

## 忘れやすい作業

- 新しい漢字を使った時は `public/fonts/kj-sans-*.woff2` を作り直す。使っている文字だけを抜いた書体なので、無い字は別の書体で出る
- 馬の静止画を出し分ける条件は、`HorseStage.astro` と `src/styles/layout/stage.css` の両方を直す
- ページや記事を足した時は `public/sitemap.xml` にも足す
- ブログの記事は `src/content/blog/<名前>/index.md` に置く。名前がそのまま住所になる。書きかけは置かない
- 登壇と Zenn は `src/data/timeline.json` に手で足す。note はビルドの時に取るので足さない
- 登壇は終わった物だけを載せる。スライドを Speaker Deck に公開したら `timeline.json` に足す

## 見た目の比較画像

手元で `--update-snapshots` を使わない。書体の描き方が CI と違い、全部の画像が変わる。更新は PR のブランチを指定して CI で行う。

```bash
gh workflow run "Update Visual Snapshots" --ref <PRのブランチ>
```

## このファイルに書くこと

読まないと間違える事だけを書く。コードや設定を読めば分かる事、理由、過去の経緯は書かない。細かい説明は、そのコードのコメントに書く。
