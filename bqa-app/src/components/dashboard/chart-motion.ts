"use client";

const frames = {
  line: [{ clipPath: "inset(-15% 110% -15% -15%)" }, { clipPath: "inset(-15%)" }],
  ring: [{ opacity: 0, scale: "0.86" }, { opacity: 1, scale: "1" }],
  bar: [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
  column: [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }],
};

// Stable callback ref so hovering and keyboard selection never restart the chart.
export function revealChart(node: Element | null) {
  if (!node || !node.animate || typeof IntersectionObserver === "undefined") return;
  const kind = node.getAttribute("data-motion") as keyof typeof frames;
  if (!frames[kind]) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;
  let animation: Animation | undefined;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (reduced.matches) return;
    animation = node.animate(frames[kind], {
      duration: kind === "line" ? 900 : 620,
      delay: Number(node.getAttribute("data-delay")) || 0,
      easing: "cubic-bezier(.22,.75,.3,1)",
      fill: "backwards",
    });
  });
  observer.observe(node);
  function cancel() {
    observer.disconnect();
    animation?.cancel();
    reduced.removeEventListener("change", cancel);
  }
  reduced.addEventListener("change", cancel);
  return cancel;
}
