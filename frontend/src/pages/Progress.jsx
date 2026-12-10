import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useStartQuiz } from '../useStartQuiz';
import { usePageTitle } from '../usePageTitle';

const STATUS_CLASS = {
  strong: 'badge-green',
  improving: 'badge-yellow',
  'needs practice': 'badge-red'
};

export default function Progress() {
  usePageTitle('Progress');
  const { request } = useAuth();
  const { startQuiz, starting, error: startError } = useStartQuiz();
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [target, setTarget] = useState(null);     // the topic row waiting for confirmation
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');
  const dialogRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    request('/api/progress')
      .then((p) => { if (!cancelled) setProgress(p); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [request, reload]);

  // Open the warning as a real modal dialog: it traps focus and Esc closes it
  useEffect(() => {
    const d = dialogRef.current;
    if (target && d && !d.open) d.showModal();
  }, [target]);

  function ask(topic) {
    setDeleteError('');
    setNotice('');
    setTarget(topic);
  }

  function cancel() {
    dialogRef.current?.close();
    setTarget(null);
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await request(`/api/progress/topics/${target.topic_id}`, { method: 'DELETE' });
      setNotice(`Deleted your results for ${target.topic}.`);
      dialogRef.current?.close();
      setTarget(null);
      setReload((n) => n + 1);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!progress) return <p className="muted" role="status">Loading…</p>;

  const { topics, recommendation: rec, message } = progress;

  if (topics.length === 0) {
    return (
      <>
        <h1 className="page-title"><span>Progress</span></h1>
        {notice && <p className="notice" role="status">{notice}</p>}
        <div className="empty">
          <h3>No quizzes taken yet</h3>
          <p>{message || 'Take a quiz on any topic and your results will show up here.'}</p>
          <Link to="/" className="btn">Go to Home</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title"><span>Progress</span></h1>
      {notice && <p className="notice" role="status">{notice}</p>}

      {rec && (
        <section className="panel" aria-labelledby="review-heading">
          <h2 id="review-heading">Review: {rec.topic}</h2>
          <p>{rec.reason}</p>

          {rec.missed?.length > 0 && (
            <>
              <h3>Questions you missed</h3>
              {rec.missed.map((m, i) => (
                <div key={i} className="review-item">
                  <p><strong>{m.question}</strong></p>
                  <p className="muted">Your answer: {m.your_answer ?? 'No answer'}</p>
                  <p>Correct answer: <strong>{m.correct_answer}</strong></p>
                  {m.explanation && <p className="explain">{m.explanation}</p>}
                </div>
              ))}
            </>
          )}

          {rec.resources?.length > 0 && (
            <>
              <h3>Study material</h3>
              <ul className="links">
                {rec.resources.map((l) => (
                  <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
                ))}
              </ul>
            </>
          )}

          {startError && <p className="error" role="alert">{startError}</p>}
          <button className="btn" disabled={starting} onClick={() => startQuiz(rec.topic_id)}>
            {starting ? 'Writing your quiz…' : 'Practice this topic'}
          </button>
        </section>
      )}

      <section aria-labelledby="topics-heading">
        <h2 id="topics-heading">All topics you have practiced</h2>
        <p className="muted">Select a topic to see your past quizzes, the questions you missed, and what to study next.</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Your results by topic">
          <table>
            <thead>
              <tr><th scope="col">Topic</th><th scope="col">Course</th><th scope="col">Attempts</th><th scope="col">Average</th><th scope="col">Level</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Remove</span></th></tr>
            </thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.topic_id}>
                  <th scope="row"><Link to={`/progress/topics/${t.topic_id}`} aria-label={`${t.topic}: see past quizzes and mistakes`}>{t.topic}</Link></th>
                  <td>{t.course}</td>
                  <td>{t.attempts}</td>
                  <td>{t.average_score}%</td>
                  <td>{t.current_difficulty}</td>
                  <td><span className={`badge ${STATUS_CLASS[t.status]}`}>{t.status}</span></td>
                  <td>
                    <button className="link-danger" aria-label={`Remove results for ${t.topic}`} onClick={() => ask(t)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <dialog ref={dialogRef} className="dialog" aria-labelledby="confirm-heading" onClose={() => setTarget(null)}>
        {target && (
          <>
            <h2 id="confirm-heading">Delete results for {target.topic}?</h2>
            <p>
              This permanently deletes your {target.attempts} quiz {target.attempts === 1 ? 'attempt' : 'attempts'} on
              this topic, including your average, your answers and the questions you missed. It cannot be undone.
            </p>
            {deleteError && <p className="error" role="alert">{deleteError}</p>}
            <div className="dialog-actions">
              <button className="btn btn-quiet" autoFocus onClick={cancel}>Keep my results</button>
              <button className="btn btn-danger" disabled={deleting} onClick={confirmDelete}>
                {deleting ? 'Deleting…' : 'Delete permanently'}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}