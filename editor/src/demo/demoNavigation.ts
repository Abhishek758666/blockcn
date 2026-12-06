import { useEffect, useMemo, useState } from "react";
import { keepsDemoSession, readDemoParams, type DemoParams } from "@/demo/params";

/** Fired after a same-room demo URL change. `popstate` does not fire for `replaceState`. */
export const DEMO_SEARCH_EVENT = "blockcn-demo-search";

/**
 * Apply a demo search string. A room change reloads, because collaboration owns
 * one socket for the life of the page. Everything else only updates the URL, so
 * the open room does not connect again and show up as another person.
 */
export function navigateDemo(search: string) {
  const next = search ? `/?${search}` : "/";
  if (!keepsDemoSession(window.location.search, search)) {
    window.location.assign(next);
    return;
  }
  window.history.replaceState(null, "", next);
  window.dispatchEvent(new Event(DEMO_SEARCH_EVENT));
}

/** The playground's URL parameters, including changes made without a reload. */
export function useDemoParams(): DemoParams {
  const [search, setSearch] = useState(() => window.location.search);
  useEffect(() => {
    const sync = () => setSearch(window.location.search);
    window.addEventListener("popstate", sync);
    window.addEventListener(DEMO_SEARCH_EVENT, sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener(DEMO_SEARCH_EVENT, sync);
    };
  }, []);
  return useMemo(() => readDemoParams(search), [search]);
}
