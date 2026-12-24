import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Data is refreshed every 5 minutes, so anything older than this means refreshes are not getting through. */
const OLD_AFTER_MS = 15 * 60_000;

/**
 * After a quiet spell the first visitor gets the old page while a new one is made in the background.
 * So this asks for the new page twice before reporting old data, and keeps asking every minute after that.
 */
export function useIsOld(fetchedAt: string) {
  const router = useRouter();
  const [old, setOld] = useState(false);
  const tries = useRef(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      if (Date.now() - Date.parse(fetchedAt) <= OLD_AFTER_MS) {
        tries.current = 0;
        setOld(false);
        timer = setTimeout(check, 60_000);
        return;
      }
      const givenUp = tries.current >= 2;
      if (givenUp) setOld(true);
      tries.current += 1;
      timer = setTimeout(() => {
        router.refresh();
        timer = setTimeout(check, 2_000);
      }, givenUp ? 60_000 : 5_000);
    };
    check();
    return () => clearTimeout(timer);
  }, [fetchedAt, router]);
  return old;
}
