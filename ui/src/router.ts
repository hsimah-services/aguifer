import { useEffect, useState } from "react";

export type Route = { kind: "home" } | { kind: "entry"; entryId: string; tab?: string };

export function parseHash(hash: string): Route {
  const segments = hash.replace(/^#\/?/, "").split("/").filter((segment) => segment !== "");
  const [category, slug, tab] = segments;
  return category !== undefined && slug !== undefined ? { kind: "entry", entryId: `${category}/${slug}`, tab } : { kind: "home" };
}

export function entryHref(entryId: string, tab?: string): string {
  return `#/${entryId}${tab === undefined ? "" : `/${tab}`}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  return route;
}
