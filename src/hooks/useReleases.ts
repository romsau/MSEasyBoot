import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { withReleases, type Catalog, type Releases } from "../lib/catalog";
import { checkReleases } from "../lib/ipc";

const RELEASES_MAX_AGE = 3_600_000;

export function useReleases(): { catalog: Catalog; refreshReleases: () => void } {
  const [releases, setReleases] = useState<Releases>({});
  const checkedAtRef = useRef(0);

  const refreshReleases = useCallback(() => {
    if (Date.now() - checkedAtRef.current < RELEASES_MAX_AGE) return;
    checkedAtRef.current = Date.now();
    checkReleases().then(
      (result) => {
        setReleases(result.releases);
        if (!result.upToDate) checkedAtRef.current = 0;
      },
      (error: unknown) => {
        console.error(error);
        checkedAtRef.current = 0;
      },
    );
  }, []);

  useEffect(refreshReleases, [refreshReleases]);

  const catalog = useMemo(() => withReleases(releases), [releases]);
  return { catalog, refreshReleases };
}
