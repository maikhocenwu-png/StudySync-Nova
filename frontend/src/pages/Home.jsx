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

  useEffect(() => {
    let cancelled = false;
    Promise.all([request('/api/courses/mine'), request('/api/progress')])
      .then(([c, p]) => { if (!cancelled) { setMine(c); setProgress(p); } })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [request]);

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
          {mine.length > 0 && <Link to="/courses">Add or remove courses</Link>}
        </div>

        {mine.length === 0 ? (
          <div className="empty">
            <h3>You have not picked any courses yet</h3>
            <p>Choose the courses you are taking. They will show up here so you can jump straight to a quiz.</p>
            <Link to="/courses" className="btn">Choose your courses</Link>
          </div>
        ) : (
          <ul className="tiles">
            {mine.map((c) => (
              <li key={c.id}>
                <Link to={`/courses/${c.id}`} className="tile">
                  <span className="tile-code">{c.code}</span>
                  <span className="tile-name">{c.name}</span>
                  <span className="tile-go">Choose a topic</span>
                </Link>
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
