import { PageHeader } from "../components/PageHeader";
import { Screen } from "../components/Screen";
import { Button, CardChoice, Chip, Choices } from "../components/ui";
import { useLanguage } from "../i18n/language";
import { cardProblem, formatBytes, type Card } from "../lib/cards";

type CardListProps = {
  cards: readonly Card[] | null;
  card: Card | undefined;
  onCard: (id: string) => void;
  onRefresh: () => void;
  onFormat: (card: Card) => void;
};

function CardList({ cards, card, onCard, onRefresh, onFormat }: CardListProps) {
  const { texts } = useLanguage();
  const formatSize = (bytes: number) => formatBytes(bytes, texts.units);

  function describeCard(candidate: Card) {
    switch (cardProblem(candidate)) {
      case "format":
        return texts.card.wrongFormat(candidate.fileSystem);
      case "locked":
        return texts.card.locked;
      case null:
        return texts.card.space(formatSize(candidate.freeBytes), formatSize(candidate.totalBytes));
    }
  }

  return (
    <section>
      <PageHeader title={texts.card.listLabel}>
        <Chip icon="restart" onClick={onRefresh}>
          {texts.card.detect}
        </Chip>
      </PageHeader>
      {cards?.length === 0 && <p className="empty muted">{texts.card.noCard}</p>}
      {cards !== null && cards.length > 0 && (
        <Choices label={texts.card.listLabel} exclusive>
          {cards.map((candidate) => {
            const problem = cardProblem(candidate);
            return (
              <CardChoice
                key={candidate.id}
                title={candidate.name}
                details={describeCard(candidate)}
                action={
                  problem === "format" && candidate.writable ? (
                    <Chip
                      onClick={() => {
                        onFormat(candidate);
                      }}
                    >
                      {texts.formatting.open}
                    </Chip>
                  ) : undefined
                }
                checked={candidate === card}
                disabled={problem !== null}
                onChange={() => {
                  onCard(candidate.id);
                }}
              />
            );
          })}
        </Choices>
      )}
    </section>
  );
}

type CardScreenProps = CardListProps & { onCancel: () => void; onContinue: () => void };

export function CardScreen({ onCancel, onContinue, ...list }: CardScreenProps) {
  const { texts } = useLanguage();
  const { cards, card } = list;
  const mustChoose = card === undefined && cards !== null && cards.length > 0;
  return (
    <Screen
      footer={
        <>
          {mustChoose && <span className="secondary-text">{texts.card.chooseCard}</span>}
          <Button variant="secondary" onClick={onCancel}>
            {texts.cancel}
          </Button>
          <Button variant="primary" disabled={card === undefined} onClick={onContinue}>
            {texts.partial.continue}
          </Button>
        </>
      }
    >
      <div className="screen-content">
        <CardList {...list} />
      </div>
    </Screen>
  );
}
