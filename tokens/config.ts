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
            showFileHeader: false,
            formatting: { commentStyle: 'none' },
          },
        },
      ],
    },
  },
};

export default config;
