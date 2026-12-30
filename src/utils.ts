export function getLogger(debugMode: boolean) {
  return {
    log: (...args: any[]): void => {
      if (debugMode) {
        console.log("[Trackspire]", ...args);
      }
    },
    error: (...args: any[]): void => {
      if (debugMode) {
        console.error("[Trackspire Error]", ...args);
      }
    },
  };
}
