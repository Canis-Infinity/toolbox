// Let the browser paint the busy state before synchronous parsing or formatting.
export function afterNextPaint() {
  return new Promise<void>((resolve) =>
    requestAnimationFrame(() => setTimeout(resolve, 0)),
  );
}
