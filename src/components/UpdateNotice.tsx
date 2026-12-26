import type { AppUpdate } from "../hooks/useAppUpdate";
import { useLanguage } from "../i18n/language";
import { Chip } from "./ui";

type UpdateNoticeProps = { appUpdate: AppUpdate; onUpdate: () => void };

export function UpdateNotice({ appUpdate, onUpdate }: UpdateNoticeProps) {
  const { texts } = useLanguage();
  switch (appUpdate.kind) {
    case "available":
      return (
        <div className="update-notice" role="status">
          {texts.appUpdate.available(appUpdate.version)}
          <Chip onClick={onUpdate}>{texts.systems.updateAction}</Chip>
        </div>
      );
    case "ready":
      return (
        <div className="update-notice" role="status">
          {texts.appUpdate.ready(appUpdate.version)}
          <Chip onClick={onUpdate}>{texts.appUpdate.restart}</Chip>
        </div>
      );
    case "running": {
      const label = texts.appUpdate.running(texts.install.percent(appUpdate.percent));
      return (
        <div
          className="update-notice update-notice--running numeric"
          role="progressbar"
          aria-label={label}
          aria-valuenow={appUpdate.percent}
        >
          {label}
          <span className="update-track">
            <i style={{ width: `${String(appUpdate.percent)}%` }} />
          </span>
        </div>
      );
    }
    case "failed":
      return (
        <div className="update-notice" role="alert">
          {texts.appUpdate.failed}
          <Chip onClick={onUpdate}>{texts.partial.retry}</Chip>
        </div>
      );
  }
}
