import { useEffect } from 'react';

/** Sets document.title; null means the home page. */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · MuseQuest` : 'MuseQuest · Read the riddle, find the statue';
  }, [title]);
}
