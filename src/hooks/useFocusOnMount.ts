import { useEffect, useRef } from "react";

export function useFocusOnMount<FocusedElement extends HTMLElement>() {
  const elementRef = useRef<FocusedElement>(null);
  useEffect(() => {
    elementRef.current?.focus({ preventScroll: true });
  }, []);
  return elementRef;
}
