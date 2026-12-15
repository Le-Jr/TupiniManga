/** The phone app calls MangaDex directly, identified by name. */
export const MANGADEX = "https://api.mangadex.org";
export const MANGADEX_HEADERS: Record<string, string> = { "User-Agent": "TupiniManga/1.0" };
export const mangadexImage = (url: string) => url;
