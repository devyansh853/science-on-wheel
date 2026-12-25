import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useInvalidation } from '../../lib/invalidation';
import { SUBJECTS } from './Experiments';
import { PageHero, Panel, EmptyState } from '../../components/Studio';
import '../../styles/learning.css';
import { celebrate } from '../../components/CompletionCelebrationHost';

export default function Quiz() {
  const { user } = useAuth();
  const portal = user?.accountType === 'STUDENT' ? '/student' : '/user';
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedExperiment = params.get('experimentId') || '';
  const [qs, setQs] = useState<any[]>([]);
  const [experimentOptions, setExperimentOptions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [current, setCurrent] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any>(null);
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState('');
  const load = async (silent = false) => {
    if (!silent) setLoading(true); setLoadError('');
    try { const [quizRes, expRes] = await Promise.all([api.get('/quizzes'), api.get('/experiments')]); setQs(quizRes.data); setExperimentOptions(expRes.data); }
    catch { if (!silent) setLoadError('The question library could not be loaded. Your selection is saved; please retry.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const loadProgress = async (silent = false) => {
    if (!silent) setProgressLoading(true); setProgressError('');
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const [historyRes, leaderboardRes] = await Promise.all([api.get('/quizzes/history'), api.get(`/quizzes/leaderboard/daily?timezone=${encodeURIComponent(timeZone)}`)]);
      setHistory(historyRes.data.attempts || []); setLeaderboard(leaderboardRes.data);
    } catch { if (!silent) setProgressError('Your quiz progress could not be loaded. Please retry.'); }
    finally { setProgressLoading(false); }
  };
  useInvalidation(['quizzes','experiments'], () => { void load(true); void loadProgress(true); });
  useEffect(() => { void loadProgress(); }, []);
  useEffect(() => { setAnswers({}); setResult(null); setCurrent(0); setSubmitError(''); }, [requestedExperiment]);
  const selectedExperiment = experimentOptions.find(e => e.id === requestedExperiment);
  const currentQuestions = useMemo(() => (requestedExperiment ? qs.filter(q => q.experimentId === requestedExperiment) : qs.filter(q => !q.experimentId)).slice(0, 10), [qs, requestedExperiment]);
  const answered = currentQuestions.filter(q => answers[q.id] !== undefined).length;
  const question = currentQuestions[current];
  const subjectMeta = (subject: string) => SUBJECTS.find(s => s.name === subject) || SUBJECTS[0];
  async function submitQuiz() {
    if (!currentQuestions.length || answered !== currentQuestions.length || submitting) return;
    setSubmitting(true); setSubmitError('');
     try { const r = await api.post('/quizzes/attempt', { answers }); setResult(r.data); void loadProgress(); celebrate('Knowledge check complete!', `You scored ${r.data.score}/${r.data.total}. Review the explanations and keep building your science story.`); }
    catch (err: any) { setSubmitError(err.response?.data?.message || 'We could not submit your answers. Please try again; your choices are still here.'); }
    finally { setSubmitting(false); }
  }
  return <div className="learning-page knowledge-page">
    <PageHero eyebrow="KNOWLEDGE CHECK · THINK IT THROUGH" title={selectedExperiment ? 'From discovery to understanding.' : 'How curious is your mind?'} description={selectedExperiment ? `Explore the science behind ${selectedExperiment.name}. Take your time, then review the explanations.` : 'Explore questions across the STEM subjects. Make your choice, follow your reasoning and learn from every answer.'} actions={<button className="secondary-button" onClick={() => navigate(`${portal}/experiments`)}>← Experiment library</button>} />
    <Panel title="Choose your challenge" subtitle="Try general science or focus on a practical you have explored."><div className="knowledge-mode"><button className={!requestedExperiment ? 'primary' : 'secondary-button'} disabled={submitting} onClick={() => setParams({})} aria-pressed={!requestedExperiment}>✧ General science</button><label className="learning-field">Experiment knowledge check<select disabled={submitting} value={requestedExperiment} onChange={e => setParams(e.target.value ? { experimentId: e.target.value } : {})}><option value="">Choose an experiment…</option>{experimentOptions.map(e => <option key={e.id} value={e.id}>{e.subject} · {e.name}</option>)}</select></label></div></Panel>
    {loading ? <Panel><p role="status">Preparing your science challenge…</p></Panel> : loadError ? <Panel><p className="learning-alert" role="alert">{loadError}</p><button className="primary" onClick={() => void load()}>Retry question library</button></Panel> : !currentQuestions.length ? <Panel><EmptyState title="This challenge is still being prepared" description="No questions have been published for this selection yet. Try another experiment or general science." /></Panel> : result ? <>
      <div className="knowledge-result"><span aria-hidden="true">{result.score / result.total >= .8 ? '🏆' : '✧'}</span><div><span className="learning-kicker">CHALLENGE COMPLETE</span><h2>{result.score} <small>/ {result.total}</small></h2><p>{result.score / result.total >= .8 ? 'Excellent scientific reasoning.' : 'Every attempt builds understanding. Explore the explanations below.'}</p></div><div className="learning-actions"><button className="primary" onClick={() => { setAnswers({}); setResult(null); setCurrent(0); }}>Try again</button><button className="secondary-button" onClick={() => navigate(`${portal}/games`)}>Play a lab game →</button></div></div>
      <Panel title="Your learning review" subtitle="Connect each answer to the science behind it."><div className="knowledge-review">{result.questions.map((q: any, i: number) => { const correct = answers[q.id] === q.correctOption; const options = [q.optionA, q.optionB, q.optionC, q.optionD]; return <article className={correct ? 'is-correct' : 'is-incorrect'} key={q.id}><span>{correct ? '✓' : '↗'} · Question {i + 1}</span><h3>{q.question}</h3><p>Your answer: {options[answers[q.id]]}</p><strong>{correct ? 'Correct answer' : `Correct answer: ${options[q.correctOption]}`}</strong>{q.explanation && <p>{q.explanation}</p>}</article>; })}</div></Panel>
    </> : <div className="knowledge-workspace">
      <aside><Panel title="Your progress" subtitle="You can revisit any question before submitting."><div className="knowledge-count"><strong>{answered}<small> / {currentQuestions.length}</small></strong><span>questions answered</span></div><progress max={currentQuestions.length} value={answered} aria-label="Questions answered"/><nav className="knowledge-steps" aria-label="Question navigation">{currentQuestions.map((q, i) => <button key={q.id} disabled={submitting} aria-current={current === i ? 'step' : undefined} aria-label={`Question ${i + 1}${answers[q.id] !== undefined ? ', answered' : ', unanswered'}`} className={answers[q.id] !== undefined ? 'answered' : ''} onClick={() => setCurrent(i)}>{String(i + 1).padStart(2, '0')}{answers[q.id] !== undefined && <small>✓</small>}</button>)}</nav><p className="learning-muted">Choose an answer, then move on when you are ready. There is no timer.</p></Panel></aside>
      <Panel className="knowledge-question-panel" title={`Question ${current + 1} of ${currentQuestions.length}`} subtitle={question?.subject || 'General science'}>
        {question && <fieldset disabled={submitting} className="knowledge-question" key={question.id}><legend><span aria-hidden="true" style={{ color: subjectMeta(question.subject).color }}>{subjectMeta(question.subject).icon}</span> {question.question}</legend><div className="knowledge-options">{[question.optionA, question.optionB, question.optionC, question.optionD].map((option, index) => <label key={index} className={answers[question.id] === index ? 'chosen' : ''}><input type="radio" name={`question-${question.id}`} value={index} checked={answers[question.id] === index} onChange={() => setAnswers(a => ({ ...a, [question.id]: index }))}/><b aria-hidden="true">{['A', 'B', 'C', 'D'][index]}</b><span>{option}</span><i aria-hidden="true">{answers[question.id] === index ? '✓' : ''}</i></label>)}</div></fieldset>}
        <div className="knowledge-navigation"><button className="secondary-button" disabled={current === 0 || submitting} onClick={() => setCurrent(i => i - 1)}>← Previous</button><span>{current + 1} / {currentQuestions.length}</span><button className="secondary-button" disabled={current === currentQuestions.length - 1 || submitting} onClick={() => setCurrent(i => i + 1)}>Next →</button></div>
        <div className="knowledge-submit">{submitError && <p role="alert" className="learning-alert">{submitError}</p>}<p role="status">{answered === currentQuestions.length ? 'All answers selected. Ready when you are.' : `${currentQuestions.length - answered} more question${currentQuestions.length - answered === 1 ? '' : 's'} to answer.`}</p><button className="primary" disabled={answered !== currentQuestions.length || submitting} onClick={submitQuiz}>{submitting ? 'Checking your answers…' : 'Submit knowledge check →'}</button></div>
      </Panel>
    </div>}
     <div className="quiz-progress-sections" aria-label="Quiz progress">
       <Panel title="Your quiz history" subtitle="Your latest knowledge checks, visible only to you.">
         {progressLoading ? <p role="status">Loading your history…</p> : progressError ? <><p className="learning-alert" role="alert">{progressError}</p><button className="primary" onClick={() => void loadProgress()}>Retry progress</button></> : !history.length ? <EmptyState title="No quiz attempts yet" description="Complete your first knowledge check and your results will appear here." /> : <div className="quiz-history-list">{history.map((attempt) => <article key={attempt.id}><div><strong>{attempt.score}/{attempt.total}</strong><span>{attempt.total ? Math.round(attempt.score / attempt.total * 100) : 0}% correct</span></div><time dateTime={attempt.createdAt}>{new Date(attempt.createdAt).toLocaleString()}</time></article>)}</div>}
       </Panel>
       <Panel title="Today’s learner leaderboard" subtitle="Daily results use your local leaderboard day. Learners are shown with privacy-safe labels.">
         {progressLoading ? <p role="status">Loading today’s leaderboard…</p> : progressError ? <p className="learning-muted">Leaderboard unavailable right now.</p> : !leaderboard?.entries?.length ? <EmptyState title="No learners have played today" description="Be the first to complete a knowledge check today." /> : <><p className="quiz-rank-callout">{leaderboard.currentUser ? <>Your rank today: <strong>#{leaderboard.currentUser.rank}</strong></> : 'Complete a knowledge check to join today’s leaderboard.'}</p><div className="quiz-leaderboard" role="table" aria-label="Daily learner leaderboard">{leaderboard.entries.map((entry: any) => <div className={entry.label === 'You' ? 'is-current' : ''} role="row" key={entry.rank}><strong>#{entry.rank}</strong><span>{entry.label}</span><span>{entry.percentage}% · {entry.score}/{entry.total}</span></div>)}</div></>}
       </Panel>
     </div>
   </div>;
}
