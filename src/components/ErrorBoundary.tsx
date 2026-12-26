import { Component, type ReactNode } from "react";
import { useLanguage } from "../i18n/language";
import { cancelInstall, discardDownloads } from "../lib/ipc";
import { Screen } from "./Screen";
import { Button } from "./ui";

function UnexpectedErrorScreen({ onHome }: { onHome: () => void }) {
  const { stopped, unexpectedError } = useLanguage().texts;
  return (
    <div className="app">
      <div className="window-drag-area" data-tauri-drag-region />
      <Screen
        footer={
          <Button variant="primary" onClick={onHome}>
            {stopped.home}
          </Button>
        }
      >
        <div className="screen-content">
          <h1 className="step-title">{stopped.marks.computer}</h1>
          <p className="stop-reason" role="alert">
            {unexpectedError}
          </p>
        </div>
      </Screen>
    </div>
  );
}

type ErrorBoundaryProps = { children: ReactNode };

export class ErrorBoundary extends Component<ErrorBoundaryProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  private readonly returnHome = () => {
    cancelInstall();
    discardDownloads();
    this.setState({ hasFailed: false });
  };

  override render(): ReactNode {
    return this.state.hasFailed ? (
      <UnexpectedErrorScreen onHome={this.returnHome} />
    ) : (
      <>{this.props.children}</>
    );
  }
}
