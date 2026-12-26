import { useCallback, useEffect, useState } from "react";
import type { CardContent } from "../lib/content";
import { asInstallError, type InstallError } from "../lib/install";
import { readCard } from "../lib/ipc";

type CardReading = { content: CardContent | null; error: InstallError | null };

const NOTHING_READ_YET: CardReading = { content: null, error: null };

export function useCardContent(cardId: string) {
  const [reading, setReading] = useState(NOTHING_READ_YET);
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    let isShown = true;
    const keep = (result: CardReading) => {
      if (isShown) setReading(result);
    };
    readCard(cardId).then(
      (content) => {
        keep({ content, error: null });
      },
      (error: unknown) => {
        console.error(error);
        keep({ content: null, error: asInstallError(error) });
      },
    );
    return () => {
      isShown = false;
    };
  }, [cardId, attempt]);

  const readAgain = useCallback(() => {
    setReading(NOTHING_READ_YET);
    setAttempt((previousAttempt) => previousAttempt + 1);
  }, []);

  return { ...reading, readAgain };
}
