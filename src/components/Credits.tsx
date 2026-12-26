import { useFocusOnMount } from "../hooks/useFocusOnMount";
import { useLanguage } from "../i18n/language";
import { CATALOG, SAMPLEBOOT } from "../lib/catalog";
import { DialogHeader } from "./Dialog";
import { Icon } from "./icon";
import { PageLink } from "./PageLink";
import { Button } from "./ui";

type CreditsProps = { onBack: () => void; onClose: () => void };

export function Credits({ onBack, onClose }: CreditsProps) {
  const { texts } = useLanguage();
  const backRef = useFocusOnMount<HTMLButtonElement>();
  return (
    <>
      <DialogHeader title={texts.credits.title} onClose={onClose} />
      <p className="dialog-message credits-message">{texts.credits.message}</p>
      <ul className="credits">
        {[SAMPLEBOOT, ...CATALOG].map(({ name, author, page }) => (
          <li key={name}>
            <PageLink url={page} className="credit">
              <span className="text-stack">
                <span className="credit-name">{name}</span>
                <span className="secondary-text">{author}</span>
              </span>
              <Icon name="external" />
            </PageLink>
          </li>
        ))}
      </ul>
      <footer className="dialog-actions">
        <Button ref={backRef} variant="secondary" onClick={onBack}>
          {texts.credits.back}
        </Button>
      </footer>
    </>
  );
}
