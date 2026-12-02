/**
 * Display labels for the shared `events` table, which stores every content
 * type (blog posts, events, news, achievements and products) behind a `type`
 * column selected by the `pages` query parameter.
 */
const CONTENT_LABELS: Record<string, { one: string; many: string }> = {
  blog: { one: "Blog Post", many: "Blog Posts" },
  event: { one: "Event", many: "Events" },
  news: { one: "News", many: "News" },
  achievements: { one: "Achievement", many: "Achievements" },
  products: { one: "Product", many: "Products" },
};

export function contentLabel(pages: string, plural = false): string {
  const entry = CONTENT_LABELS[pages];
  if (!entry) {
    return "Content";
  }
  return plural ? entry.many : entry.one;
}
