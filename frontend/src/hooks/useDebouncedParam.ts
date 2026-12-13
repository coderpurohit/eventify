import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebounce } from './useDebounce';

/**
 * A text input whose value lives in the URL (shareable, back-button friendly) but is only written
 * after the user pauses typing. Also follows outside changes, such as the navbar search box.
 */
export function useDebouncedParam(key: string, delay = 400): [string, (value: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlValue = searchParams.get(key) ?? '';
  const [draft, setDraft] = useState(urlValue);
  const debounced = useDebounce(draft, delay);
  const lastWritten = useRef(urlValue);

  // The URL changed from somewhere else: show it in the input.
  useEffect(() => {
    if (urlValue !== lastWritten.current) {
      lastWritten.current = urlValue;
      setDraft(urlValue);
    }
  }, [urlValue]);

  // The user paused typing: write to the URL and go back to page 1.
  useEffect(() => {
    if (debounced === lastWritten.current) return;
    lastWritten.current = debounced;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (debounced) next.set(key, debounced);
        else next.delete(key);
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debounced, key, setSearchParams]);

  return [draft, setDraft];
}
