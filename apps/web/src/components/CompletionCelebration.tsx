import { useEffect, useState } from 'react';
import './CompletionCelebration.css';
export function CompletionCelebration({ title = 'Discovery complete!', detail = 'Your learning journey has been recorded.' }: { title?: string; detail?: string }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => setVisible(false), 5200); return () => window.clearTimeout(timer); }, []);
  if (!visible) return null;
  return <aside className="completion-celebration" role="dialog" aria-modal="true" aria-labelledby="completion-title" aria-describedby="completion-detail"><div className="completion-card"><button className="completion-close" type="button" aria-label="Dismiss celebration" onClick={() => setVisible(false)}>×</button><img src="/completion-celebration.png" alt="Celebration mascot congratulating the learner" /><div className="completion-copy"><span aria-hidden="true">🏆</span><strong id="completion-title">{title}</strong><p id="completion-detail">{detail}</p><button className="completion-continue" type="button" onClick={() => setVisible(false)}>Continue exploring <span aria-hidden="true">→</span></button></div></div></aside>;
}
