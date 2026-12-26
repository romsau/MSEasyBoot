import { useState } from "react";
import { selectedCard, type Card } from "../lib/cards";
import { listCards } from "../lib/ipc";

export function useCards() {
  const [cards, setCards] = useState<readonly Card[] | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);

  function refreshCards() {
    listCards().then(setCards, (error: unknown) => {
      console.error(error);
      setCards([]);
    });
  }

  return {
    cards,
    card: selectedCard(cards, cardId),
    chooseCard: setCardId,
    refreshCards,
    readCardsAgain: () => {
      setCards(null);
      refreshCards();
    },
    forgetCard: () => {
      setCardId(null);
    },
  };
}
