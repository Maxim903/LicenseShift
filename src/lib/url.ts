/**
 * Build an internal URL that respects the site base path
 * (e.g. `/LicenseShift/` on GitHub Pages, `/` on a custom domain).
 */
export function href(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.replace(/^\//, '');
  return clean ? `${base}/${clean}` : `${base}/`;
}
