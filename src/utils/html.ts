/** Escape HTML special characters */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url, "https://example.invalid");
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Minimal markdown to HTML with XSS protections */
export function md(text: string): string {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="ym-code">$2</pre>')
    .replace(/`([^`]+)`/g, '<code class="ym-ic">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, url) =>
      isSafeUrl(url)
        ? `<a href="${escapeHtml(url)}">${label}</a>`
        : label,
    )
    .replace(/\n/g, "<br/>");
}
