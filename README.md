# website

Astro の静的サイトを Cloudflare Workers の Static Assets で配信しています。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm exec cf deploy ./dist --dry-run
```

Cloudflare CLI は `cf@1.0.0` を使用します。dry-run は認証情報なしで `dist/` を検証し、`.cloudflare/output/` に成果物を生成します。GitHub Actions は同じ成果物を `pnpm exec cf deploy --prebuilt` でデプロイします。

`cloudflare.config.ts` は Worker 名とカスタム 404 を設定します。レスポンスヘッダは `public/_headers`、`kajitack.com` の紐づけと `www` のリダイレクトは Cloudflare ダッシュボードで管理します。

[Cloudflare CLI の静的アセット配信](https://developers.cloudflare.com/cf/projects/#deploy-a-static-assets-directory)
