export const normalizeImageSrc = (
  src: string | null | undefined,
  fallback = "/static/default_avatar.png"
) => {
  const value = String(src || "")
    .trim()
    .replace(/\s+/g, "");

  if (!value) return fallback;
  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("cloud://")
  ) {
    if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/__tmp__\//i.test(value)) {
      return fallback;
    }
    return value;
  }
  if (value.startsWith("wxfile://") || value.startsWith("file://")) return fallback;
  if (value.startsWith("static/")) return `/${value}`;
  if (value.startsWith("./static/")) return value.slice(1);

  if (value.startsWith("/pages/") || value.startsWith("pages/")) {
    const staticIndex = value.indexOf("/static/");
    if (staticIndex >= 0) {
      return value.slice(staticIndex);
    }
  }

  return value;
};
