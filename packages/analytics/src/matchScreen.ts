/** Returns the first route pattern (react-router style, `:param` segments) that matches the path. */
export function matchScreen(pathname: string, routes: readonly string[]): string | undefined {
  const parts = pathname.split('/').filter(Boolean);
  return routes.find((route) => {
    const routeParts = route.split('/').filter(Boolean);
    return (
      routeParts.length === parts.length &&
      routeParts.every((part, i) => part.startsWith(':') || part === parts[i])
    );
  });
}
