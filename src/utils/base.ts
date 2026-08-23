/** Vite `BASE_URL` includes a trailing slash; React Router's basename does not. */
export function routerBasename(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, '');
  return trimmed === '' ? '/' : trimmed;
}
