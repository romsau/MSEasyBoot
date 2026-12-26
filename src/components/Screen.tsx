import type { PointerEvent, ReactNode } from "react";
import { useFocusOnMount } from "../hooks/useFocusOnMount";

type ScreenProps = {
  variant?: "step" | "welcome";
  footer?: ReactNode;
  children: ReactNode;
};

function leaveFocusToClickedElement(event: PointerEvent<HTMLElement>) {
  event.currentTarget.removeAttribute("tabindex");
}

export function Screen({ variant = "step", footer, children }: ScreenProps) {
  const screenRef = useFocusOnMount<HTMLElement>();
  return (
    <main
      ref={screenRef}
      className={`screen screen--${variant}`}
      tabIndex={-1}
      onPointerDown={leaveFocusToClickedElement}
    >
      {children}
      {footer !== undefined && <footer className="screen-footer">{footer}</footer>}
    </main>
  );
}
