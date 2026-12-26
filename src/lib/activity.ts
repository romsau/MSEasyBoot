function pauseGradients(): void {
  document.documentElement.dataset.gradients = "paused";
}

function resumeGradients(): void {
  delete document.documentElement.dataset.gradients;
}

export function followWindowActivity(): void {
  addEventListener("blur", pauseGradients);
  addEventListener("focus", resumeGradients);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGradients();
    else if (document.hasFocus()) resumeGradients();
  });
}
