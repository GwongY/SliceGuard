"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseProgress, PROGRESS_EVENT, rawProgress, type Progress } from "./progress";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(PROGRESS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PROGRESS_EVENT, onChange);
  };
}

/** Saved progress from localStorage; empty on the server and during hydration. */
export function useProgress(): Progress {
  const raw = useSyncExternalStore(subscribe, () => rawProgress(), () => "");
  return useMemo(() => parseProgress(raw), [raw]);
}
