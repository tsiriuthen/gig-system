"use client";

import { useCallback, useEffect, useState } from "react";
import { loadOptions, type FormOptions } from "../applicants/api";

/**
 * Loads what an employee page needs once the user is known: `load` for the page's own data,
 * plus positions, rates and site managers. `state` drives the loading and error screens.
 */
export function usePageData<T>(signedIn: boolean, load: () => Promise<T>) {
  const [data, setData] = useState<{ value: T; options: FormOptions }>();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    setFailed(false);
    try {
      const [value, options] = await Promise.all([load(), loadOptions()]);
      setData({ value, options });
    } catch {
      setFailed(true);
    }
  }, [load]);

  useEffect(() => {
    if (!signedIn) return;
    let stop = false;
    Promise.all([load(), loadOptions()]).then(
      ([value, options]) => { if (!stop) setData({ value, options }); },
      () => { if (!stop) setFailed(true); },
    );
    return () => { stop = true; };
  }, [signedIn, load]);

  const state: "ready" | "loading" | "error" = data ? "ready" : failed ? "error" : "loading";
  return { data, state, reload };
}
