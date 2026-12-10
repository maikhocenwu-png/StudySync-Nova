import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useStartQuiz } from '../useStartQuiz';
import { usePageTitle } from '../usePageTitle';
import AiNotice from '../components/AiNotice';

export default function Home() {
  usePageTitle('Home');
  const { request, user } = useAuth();
  const { startQuiz, starting, error: startError } = useStartQuiz();
  const [mine, setMine] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [removed, setRemoved] = useState(null);   // the course just taken off the list, so it can be undone
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([request('/api/courses/mine'), request('/api/progress')])
      .then(([c, p]) => { if (!cancelled) { setMine(c); setProgress(p); } })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [request]);

  // Taking a course off the list only hides it from Home. Quiz results are kept.
  async function removeCourse(course) {
    setBusy(true);
    setActionError('');
    try {
      await request(`/api/courses/${course.id}/enroll`, { method: 'DELETE' });
      setMine((list) => list.filter((c) => c.id !== course.id));
      setRemoved(course);
    } catch (err) {
      setActionError(`Could not remove ${course.code}. ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function undoRemove() {
    const course = removed;
    setBusy(true);
    setActionError('');
    try {
      await request(`/api/courses/${course.id}/enroll`, { method: 'POST' });
      setMine((list) => [...list, course].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })));
      setRemoved(null);
    } catch (err) {
      setActionError(`Could not add ${course.code} back. ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!mine || !progress) return <p className="muted" role="status">Loading…</p>;

  const rec = progress.recommendation;

  return (
    <>
      <h1 className="page-title"><span>Hi, {user?.name}</span></h1>
      <AiNotice />

      {rec && (
        <section className="panel next" aria-labelledby="next-heading">
          <div>
            <h2 id="next-heading">Study next: {rec.topic}</h2>
            <p>{rec.reason}</p>
            {startError && <p className="error" role="alert">{startError}</p>}
          </div>
          <div className="next-actions">
            <button className="btn" disabled={starting} onClick={() => startQuiz(rec.topic_id)}>
              {starting ? 'Writing your quiz…' : 'Practice this topic'}
            </button>
            <Link to="/progress">See what to review</Link>
          </div>
        </section>
      )}

      <section aria-labelledby="mine-heading">
        <div className="section-head">
          <h2 id="mine-heading">Your courses</h2>
          {mine.length > 0 && <Link to="/courses">Add more courses</Link>}
        </div>

        {removed && (
          <p className="notice" role="status">
            Removed {removed.code} from your courses. Your quiz results are kept.{' '}
            <button className="link-plain" disabled={busy} onClick={undoRemove}>Undo</button>
          </p>
        )}
        {actionError && <p className="error" role="alert">{actionError}</p>}

        {mine.length === 0 ? (
          <div className="empty">
            <h3>You have not picked any courses yet</h3>
            <p>Choose the courses you are taking. They will show up here so you can jump straight to a quiz.</p>
            <Link to="/courses" className="btn">Choose your courses</Link>
          </div>
        ) : (
          <ul className="tiles">
            {mine.map((c) => (
              <li key={c.id} className="tile-item">
                <Link to={`/courses/${c.id}`} className="tile">
                  <span className="tile-code">{c.code}</span>
                  <span className="tile-name">{c.name}</span>
                  <span className="tile-go">Choose a topic</span>
                </Link>
                <button className="link-danger tile-remove" disabled={busy}
                        aria-label={`Remove ${c.code} ${c.name} from my courses`}
                        onClick={() => removeCourse(c)}>
                  Remove
                </button>
              </li>
            ))}
            <li>
              <Link to="/courses" className="tile tile-add">
                <span className="tile-plus" aria-hidden="true">+</span>
                <span className="tile-name">Add another course</span>
              </Link>
            </li>
          </ul>
        )}
      </section>
    </>
  );
}
