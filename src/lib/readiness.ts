import { reportError } from "./monitoring";

// Share one database check per process. Keep the underlying work in flight
// after a caller times out, so polling cannot build up a queue of queries.
export function createReadiness(check: () => Promise<unknown>, timeoutMs = 2000, ttlMs = 3000) {
  let pending: Promise<boolean> | undefined;
  let previous: boolean | undefined;
  let expires = 0;

  function record(ready: boolean) {
    if (ready !== previous) {
      if (!ready) reportError("readiness.failed", 503);
      else if (previous === false) console.info(JSON.stringify({ level: "info", event: "readiness.recovered" }));
    }
    previous = ready;
    expires = Date.now() + ttlMs;
    return ready;
  }

  return async function ready() {
    if (previous !== undefined && Date.now() < expires) return previous;
    if (!pending) {
      pending = Promise.resolve().then(check).then(() => true, () => false)
        .finally(() => { pending = undefined; });
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const deadline = new Promise<boolean>(resolve => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      });
      return record(await Promise.race([pending, deadline]));
    } finally {
      clearTimeout(timer);
    }
  };
}
