/** The card may not be drawn yet while the chart is moving, so this keeps looking for up to a second. */
export function focusCard(id: string) {
  const until = performance.now() + 1000;
  const look = () => {
    // Someone who has already moved on to another control keeps their place.
    if (document.activeElement !== document.body) return;
    const card = document.querySelector<HTMLElement>(`[data-person="${CSS.escape(id)}"]`);
    if (card) card.focus({ preventScroll: true });
    else if (performance.now() < until) requestAnimationFrame(look);
  };
  // Starts after the panel, which holds the focus until now, has been removed.
  requestAnimationFrame(look);
}
