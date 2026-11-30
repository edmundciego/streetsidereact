// Rendered pages and redirects may depend on cookies such as theme, language,
// and selected module. Do not let a shared CDN reuse one visitor's response.
export const PRIVATE_CACHE_CONTROL = "private, no-store";

export const setPrivateSsrCache = (res) => {
  if (res) res.setHeader("Cache-Control", PRIVATE_CACHE_CONTROL);
};
