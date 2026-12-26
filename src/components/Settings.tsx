import { useState } from "react";
import { useFocusOnMount } from "../hooks/useFocusOnMount";
import { LANGUAGE_CODES, LANGUAGE_NAMES, LANGUAGES, useLanguage } from "../i18n/language";
import { chooseTheme, savedTheme, THEMES } from "../lib/theme";
import { DialogHeader } from "./Dialog";
import { GithubMark, Icon } from "./icon";
import { Button, Options } from "./ui";

type SettingsProps = {
  isBackFromCredits: boolean;
  onCredits: () => void;
  onRepository: () => void;
  onClose: () => void;
};

export function Settings(props: SettingsProps) {
  const { isBackFromCredits, onCredits, onRepository, onClose } = props;
  const { language, texts, chooseLanguage } = useLanguage();
  const [theme, setTheme] = useState(savedTheme);
  const focusedRef = useFocusOnMount<HTMLButtonElement>();

  return (
    <>
      <DialogHeader
        title={texts.settings.title}
        closeRef={isBackFromCredits ? null : focusedRef}
        onClose={onClose}
      />
      <h3>
        <Icon name="globe" />
        {texts.settings.language}
      </h3>
      <Options
        label={texts.settings.language}
        options={LANGUAGES}
        labels={LANGUAGE_CODES}
        tooltips={LANGUAGE_NAMES}
        value={language}
        onChange={chooseLanguage}
      />
      <h3 className="settings-divider">
        <Icon name="theme" />
        {texts.settings.theme}
      </h3>
      <Options
        label={texts.settings.theme}
        options={THEMES}
        labels={texts.settings.themes}
        value={theme}
        onChange={(selectedTheme) => {
          chooseTheme(selectedTheme);
          setTheme(selectedTheme);
        }}
      />
      <footer className="settings-actions">
        <Button
          ref={isBackFromCredits ? focusedRef : null}
          variant="secondary"
          mark={<Icon name="people" />}
          onClick={onCredits}
        >
          {texts.credits.title}
        </Button>
        <Button variant="secondary" mark={<GithubMark />} onClick={onRepository}>
          {texts.settings.github}
        </Button>
      </footer>
    </>
  );
}
