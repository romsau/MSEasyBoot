import { Screen } from "../components/Screen";
import { Button } from "../components/ui";
import { UpdateNotice } from "../components/UpdateNotice";
import type { AppUpdate } from "../hooks/useAppUpdate";
import { useLanguage } from "../i18n/language";

type WelcomeScreenProps = {
  appUpdate: AppUpdate | null;
  onUpdate: () => void;
  onStart: () => void;
  onCredits: () => void;
};

export function WelcomeScreen(props: WelcomeScreenProps) {
  const { appUpdate, onUpdate, onStart, onCredits } = props;
  const { texts } = useLanguage();
  return (
    <Screen variant="welcome">
      <h1 className="title title--welcome">
        MSEasy<span className="gradient-text">Boot</span>
      </h1>
      <p className="welcome-subtitle">{texts.welcome.subtitle}</p>
      <Button variant="primary" disabled={appUpdate?.kind === "running"} onClick={onStart}>
        {texts.welcome.start}
      </Button>
      {appUpdate && <UpdateNotice appUpdate={appUpdate} onUpdate={onUpdate} />}
      <button type="button" className="credits-link" aria-haspopup="dialog" onClick={onCredits}>
        {texts.credits.title}
      </button>
    </Screen>
  );
}
