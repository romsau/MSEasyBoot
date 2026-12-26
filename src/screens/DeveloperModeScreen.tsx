import { Gestures } from "../components/Gestures";
import { PageHeader } from "../components/PageHeader";
import { Screen } from "../components/Screen";
import { Button } from "../components/ui";
import { useLanguage } from "../i18n/language";

type DeveloperModeScreenProps = { onClose: () => void };

export function DeveloperModeScreen({ onClose }: DeveloperModeScreenProps) {
  const { introduction, gestures, caution, understood } = useLanguage().texts.developerMode;
  return (
    <Screen
      footer={
        <Button variant="primary" onClick={onClose}>
          {understood}
        </Button>
      }
    >
      <PageHeader title="Developer Mode" />
      <p className="step-introduction">{introduction}</p>
      <Gestures gestures={gestures} />
      <p className="developer-mode-caution">{caution}</p>
    </Screen>
  );
}
