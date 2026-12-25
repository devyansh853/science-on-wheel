import { useEffect, useState } from 'react';
import { CompletionCelebration } from './CompletionCelebration';
type Celebration = { title?: string; detail?: string };
export function CompletionCelebrationHost() {
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  useEffect(() => {
    const show = (event: Event) => setCelebration((event as CustomEvent<Celebration>).detail || {});
    window.addEventListener('sow:celebrate', show);
    return () => window.removeEventListener('sow:celebrate', show);
  }, []);
  return celebration ? <CompletionCelebration key={`${celebration.title}-${celebration.detail}`} title={celebration.title} detail={celebration.detail} /> : null;
}
export function celebrate(title: string, detail: string) { window.dispatchEvent(new CustomEvent('sow:celebrate', { detail: { title, detail } })); }
