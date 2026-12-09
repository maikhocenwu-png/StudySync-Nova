import { useEffect } from 'react';

// Sets the browser tab title, so screen readers and tab lists say which page you are on
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | StudySync Nova` : 'StudySync Nova';
  }, [title]);
}
