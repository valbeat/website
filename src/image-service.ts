import type { ImageTransform, LocalImageService } from "astro";
import sharpService from "astro/assets/services/sharp";

const WIDTHS = [640, 1280];
const SIZES = "(min-width: 45rem) 40rem, 100vw";

const service: LocalImageService = {
  ...sharpService,
  validateOptions(options: ImageTransform, ...rest) {
    const { src } = options;
    if (typeof src === "object" && "width" in src && !options.widths) {
      const width = Math.min(src.width, WIDTHS[1]);
      options.width = width;
      options.height = Math.round((width * src.height) / src.width);
      options.widths = WIDTHS.filter((size) => size < width).concat(width);
      options.sizes ??= SIZES;
    }
    return sharpService.validateOptions?.(options, ...rest) ?? options;
  },
};

export default service;
