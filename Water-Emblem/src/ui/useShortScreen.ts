import { useEffect, useState } from 'react';

/**
 * Landscape phone check (PLAN 228): screens built for desktop switch to a compact
 * layout when the window is this short. 844x390 and 667x375 are both "short".
 */
export const SHORT_SCREEN_MAX_HEIGHT = 520;

export function isShortScreen(height: number): boolean {
  return height <= SHORT_SCREEN_MAX_HEIGHT;
}

export function useShortScreen(): boolean {
  const read = () => (typeof window === 'undefined' ? false : isShortScreen(window.innerHeight));
  const [short, setShort] = useState(read);
  useEffect(() => {
    const onResize = () => setShort(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return short;
}
