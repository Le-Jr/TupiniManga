/** Served by tools/mangadex-proxy.cjs; without it, Open Library is used. */
export const MANGADEX = "/mangadex";
export const MANGADEX_HEADERS: Record<string, string> = {};
export const mangadexImage = (url: string) => url.replace("https://uploads.mangadex.org/", `${MANGADEX}/`);
