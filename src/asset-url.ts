// resolve a static asset against the editor bundle rather than the page, so the
// editor still finds its files when a host page loads index.js from a subpath
const assetUrl = (path: string) => new URL(path, import.meta.url).toString();

export { assetUrl };
