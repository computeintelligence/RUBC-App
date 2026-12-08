const redirectRoot = import.meta.env.VITE_SUPABASE_AUTH_REDIRECT_URL;

export function getSupabaseRedirectUrl(route) {
  if (typeof window === "undefined") {
    throw new Error("Supabase redirects can only be created in the browser.");
  }

  const base = redirectRoot || `${window.location.protocol}//${window.location.host}/`;
  const url = new URL(base);
  url.hash = `/${String(route).replace(/^\/+/, "")}`;
  return url.toString();
}

export function navigateToRoute(route, replace = false) {
  const url = getSupabaseRedirectUrl(route);
  if (replace) window.location.replace(url);
  else window.location.assign(url);
}
