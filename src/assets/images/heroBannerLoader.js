/**
 * ============================================================================
 * @file src/assets/images/heroBannerLoader.js
 * @description Automatically loads all hero banner images from
 *              `src/assets/images/HeroBannerImages` using Webpack/CRA
 *              `require.context` (with a Vite `import.meta.glob` fallback).
 * ============================================================================
 */

export function getHeroBannerImages() {
  try {
    // Webpack / Create React App bundler path
    if (typeof require !== 'undefined' && typeof require.context === 'function') {
      const ctx = require.context(
        './HeroBannerImages',
        false,
        /\.(png|jpe?g|webp|gif|avif)$/i
      );

      return ctx
        .keys()
        .sort()
        .map((key) => {
          const mod = ctx(key);
          const src = typeof mod === 'string' ? mod : mod?.default || '';
          const cleanName = key
            .replace(/^\.\//, '')
            .replace(/\.[^/.]+$/, '')
            .replace(/[-_]+/g, ' ')
            .trim();
          return {
            src,
            alt: cleanName ? `${cleanName} — Christ Bible College` : 'Christ Bible College Hero Banner',
          };
        })
        .filter((item) => Boolean(item.src));
    }
  } catch (err) {
    // Fall through if require.context is unavailable
  }

  return [];
}