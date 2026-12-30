// Style Dictionary の設定。tokens.json（DTCG）から CSS custom properties を生成する。
// リポジトリルートから `pnpm tokens:build` で実行する前提のパス。
// 色の値は --p-dark-*（color グループ）と --p-light-*（light グループ）になる。
// 画面で使う役割の名前（--ink など）は src/styles/base/roles.css で付ける。
import type { Config } from "style-dictionary/types";

const config: Config = {
  source: ['tokens/tokens.json'],
  hooks: {
    transforms: {
      'name/kajitack': {
        type: 'name',
        transform: (token) => {
          const [group, ...rest] = token.path;
          if (group === 'color') return ['p', 'dark', ...rest].join('-');
          if (group === 'light') return ['p', 'light', ...rest].join('-');
          return token.path.join('-');
        },
      },
    },
  },
  platforms: {
    css: {
      transformGroup: 'css',
      transforms: ['name/kajitack'],
      buildPath: 'tokens/build/',
      files: [
        {
          destination: 'tokens.css',
          format: 'css/variables',
          options: {
            outputReferences: true,
          },
        },
      ],
    },
  },
};

export default config;
