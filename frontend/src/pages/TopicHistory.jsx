import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useStartQuiz } from '../useStartQuiz';
import { usePageTitle } from '../usePageTitle';

const STATUS_CLASS = {
  strong: 'badge-green',
  improving: 'badge-yellow',
  'needs practice': 'badge-red'
};

function when(iso) {
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function TopicHistory() {
  const { topicId } = useParams();
  const { request } = useAuth();
  const { startQuiz, starting, error: startError } = useStartQuiz();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  usePageTitle(data ? `${data.topic.title} history` : 'Past quizzes');

  useEffect(() => {
    let cancelled = false;
    request(`/api/progress/topics/${topicId}`)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [topicId, request]);

  if (error) {
    return (
      <>
        <Link to="/progress" className="back">Back to Progress</Link>
        <p className="error" role="alert">{error}</p>
      </>
    );
  }
  if (!data) return <p className="muted" role="status">Loading…</p>;

  const { topic, summary, suggestion, mistakes, resources, attempts } = data;

  return (
    <>
      <Link to="/progress" className="back">Back to Progress</Link>
      <h1 className="page-title"><span>{topic.title}</span></h1>
      <p className="lead">{topic.course_code} {topic.course_name}</p>

      <dl className="stats">
        <div><dt>Quizzes taken</dt><dd>{summary.attempts}</dd></div>
        <div><dt>Average</dt><dd>{summary.average_score}%</dd></div>
        <div><dt>Best</dt><dd>{summary.best_score}%</dd></div>
        <div><dt>Latest</dt><dd>{summary.latest_score}%</dd></div>
        <div><dt>Status</dt><dd><span className={`badge ${STATUS_CLASS[summary.status]}`}>{summary.status}</span></dd></div>
      </dl>

      <section className="panel" aria-labelledby="next-steps">
        <h2 id="next-steps">What to study next</h2>
        <p>{suggestion}</p>
        {resources.length > 0 && (
          <ul className="links">
            {resources.map((l) => (
              <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
            ))}
          </ul>
        )}
        {startError && <p className="error" role="alert">{startError}</p>}
        <button className="btn" disabled={starting} onClick={() => startQuiz(topic.id)}>
          {starting ? 'Writing your quiz…' : 'Practice this topic'}
        </button>
      </section>

      <section aria-labelledby="mistakes-heading">
        <h2 id="mistakes-heading">Mistakes to review</h2>
        {mistakes.length === 0 ? (
          <p className="muted">You have not missed a question on this topic. Nice work.</p>
        ) : (
          <div className="panel">
            {mistakes.map((m, i) => (
              <div key={i} className="review-item">
                <p><strong>{m.question}</strong></p>
                <p className="muted">Your answer: {m.your_answer ?? 'No answer'}</p>
                <p>Correct answer: <strong>{m.correct_answer}</strong></p>
                {m.explanation && <p className="explain">{m.explanation}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="past-heading">
        <h2 id="past-heading">Past quizzes</h2>
        <p className="muted">Newest first. Open a quiz to see every question.</p>
        {attempts.map((a) => (
          <details key={a.quiz_id} className="attempt">
            <summary>
              <span className="attempt-when">{when(a.completed_at)}</span>
              <span className="attempt-score">{a.score}% ({a.correct} of {a.total} correct)</span>
              <span className="muted">{a.difficulty}</span>
            </summary>
            <ol className="attempt-questions">
              {a.questions.map((x, i) => (
                <li key={i} className="review-item">
                  <p><strong>{x.prompt}</strong></p>
                  <ul className="answers">
                    {x.choices.map((c, ci) => {
                      const isCorrect = ci === x.correct_answer;
                      const isYours = ci === x.your_answer;
                      return (
                        <li key={ci} className={isCorrect ? 'answer is-correct' : isYours ? 'answer is-wrong' : 'answer'}>
                          {c}
                          {isCorrect && isYours && <strong> (your answer, correct)</strong>}
                          {isCorrect && !isYours && <strong> (correct answer)</strong>}
                          {isYours && !isCorrect && <strong> (your answer)</strong>}
                        </li>
                      );
                    })}
                  </ul>
                  {x.your_answer === null && <p className="muted">You did not answer this question.</p>}
                  {x.explanation && <p className="explain">{x.explanation}</p>}
                </li>
              ))}
            </ol>
          </details>
        ))}
      </section>
    </>
  );
}
