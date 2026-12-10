import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useStartQuiz } from '../useStartQuiz';
import { usePageTitle } from '../usePageTitle';
import AiNotice from '../components/AiNotice';

export default function CourseTopics() {
  usePageTitle('Choose a topic');
  const { id } = useParams();
  const { request } = useAuth();
  const { startQuiz, starting, error: startError } = useStartQuiz();
  const [topics, setTopics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    request(`/api/courses/${id}/topics`)
      .then((data) => { if (!cancelled) setTopics(data); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [id, request]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!topics) return <p className="muted" role="status">Loading topics… The first time anyone opens a course, AI writes its topic list, which can take a few seconds.</p>;

  return (
    <>
      <Link to="/" className="back">Back to Home</Link>
      <h1 className="page-title"><span>Choose a topic</span></h1>
      <AiNotice>Each quiz is written by AI (Google Gemini) when you press Start quiz. It can take a few seconds.</AiNotice>
      {startError && <p className="error" role="alert">{startError}</p>}
      {topics.length === 0 && <p className="muted">This course has no topics yet.</p>}
      <ul className="course-list">
        {topics.map((t) => (
          <li key={t.id} className="course-row">
            <span className="course-name">{t.title}</span>
            <button className="btn btn-small" disabled={starting} onClick={() => startQuiz(t.id)}>
              {starting ? 'Writing quiz…' : 'Start quiz'}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
