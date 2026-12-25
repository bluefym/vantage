import { useCallback, useEffect, useRef } from 'react';

// Scrolls to the section a link asked for. Charts and cards above it are still settling when the
// page opens, so it follows the section until the student scrolls.
export function useSectionScroll(section, onHandled) {
  const scrollRef = useRef(null);
  const places = useRef({});
  const target = useRef(null);
  const go = useCallback((id) => {
    if (places.current[id] != null) scrollRef.current?.scrollTo({ y: Math.max(0, places.current[id] - 12), animated: false });
  }, []);
  useEffect(() => {
    if (!section) return;
    target.current = section;
    go(section);
    onHandled();
  }, [section, go, onHandled]);
  const placeOf = (id) => (e) => {
    places.current[id] = e.nativeEvent.layout.y;
    if (target.current === id) go(id);
  };
  return { placeOf, scrollProps: { scrollRef, onScrollBeginDrag: () => (target.current = null) } };
}
