import * as React from 'react';

export function useSecondsLeft(until?: number | null) {
  const calc = React.useCallback(
    () => (until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0),
    [until]
  );

  const [left, setLeft] = React.useState<number>(calc);

  React.useEffect(() => {
    setLeft(calc());
    if (!until) return;
    const id = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(id);
  }, [until, calc]);

  return left;
}