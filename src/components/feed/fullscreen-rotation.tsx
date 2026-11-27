"use client";

import { useEffect } from "react";

// The manifest locks the installed app to portrait, which also stops fullscreen
// video from rotating. Let the screen follow the phone while in fullscreen.
export function FullscreenRotation() {
  useEffect(() => {
    function handleChange() {
      // lock() is missing from TypeScript's DOM types and from iOS Safari.
      const orientation = window.screen.orientation as
        | (ScreenOrientation & { lock?: (type: "any") => Promise<void> })
        | undefined;
      if (!orientation?.lock) return;

      if (document.fullscreenElement) {
        // Rejects where locking isn't allowed, e.g. desktop browsers.
        orientation.lock("any").catch(() => {});
      } else {
        // Back to the manifest's portrait lock.
        orientation.unlock();
      }
    }

    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  return null;
}
