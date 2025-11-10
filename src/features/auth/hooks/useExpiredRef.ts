import * as React from 'react';

export function useExpiredRef(expiresAt?: number | null) {
  const ref = React.useRef(false);

  React.useEffect(() => {
    const update = () => {
      if (!expiresAt) {
        ref.current = false;
        return;
      }
      ref.current = Date.now() >= expiresAt;
    };

    update(); // первичный расчёт

    if (!expiresAt) return;
    const id = setInterval(update, 500); // обновляем ref, не стейт
    return () => clearInterval(id);
  }, [expiresAt]);

  return ref;
}