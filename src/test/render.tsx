import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach } from "vitest";
import { LanguageProvider, type Language } from "../i18n/language";
import "./dialog";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

export function show(screen: ReactNode, language: Language = "fr") {
  localStorage.setItem("mseasyboot.language", language);
  return { user: userEvent.setup(), ...render(<LanguageProvider>{screen}</LanguageProvider>) };
}

export function deferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Value>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}
