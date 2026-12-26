import { useEffect, useState } from "react";
import { checkUpdate, downloadUpdate, restartToUpdate } from "../lib/ipc";

type UpdateStep = { kind: "available" | "ready" | "failed" } | { kind: "running"; percent: number };

export type AppUpdate = UpdateStep & { version: string };

export function useAppUpdate() {
  const [version, setVersion] = useState<string | null>(null);
  const [step, setStep] = useState<UpdateStep>({ kind: "available" });

  useEffect(() => {
    checkUpdate().then(setVersion, console.error);
  }, []);

  function fail(error: unknown) {
    console.error(error);
    setStep({ kind: "failed" });
  }

  function startUpdate() {
    setStep({ kind: "running", percent: 0 });
    downloadUpdate((percent) => {
      setStep((current) => (current.kind === "running" ? { kind: "running", percent } : current));
    }).then(() => {
      setStep({ kind: "ready" });
    }, fail);
  }

  function restart() {
    setStep({ kind: "running", percent: 100 });
    restartToUpdate().catch(fail);
  }

  const appUpdate: AppUpdate | null = version === null ? null : { ...step, version };
  return { appUpdate, continueUpdate: step.kind === "ready" ? restart : startUpdate };
}
