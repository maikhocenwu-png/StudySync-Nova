import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useStartQuiz } from '../useStartQuiz';
import { usePageTitle } from '../usePageTitle';
import AiNotice from '../components/AiNotice';

const SOURCE_LABEL = {
  gemini: 'Written by AI (Gemini)',
  mixed: 'Written by AI (Gemini), plus saved AI questions',
  bank: 'Saved AI questions from earlier quizzes',
  mock: 'Sample questions, because the AI could not be reached. Try again later for AI-written ones'
};

// Wrapper: a new location.key remounts the session, so a fresh quiz starts with clean state
export default function Quiz() {
  const { state, key } = useLocation();
  if (!state?.quizData) return <Navigate to="/" replace />;
  return <QuizSession key={key} quizData={state.quizData} />;
}

function StudyLinks({ resources }) {
  if (!resources || resources.length === 0) return null;
  return (
    <section className="panel">
      <h2>Study this topic</h2>
      <ul className="links">
        {resources.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuizSession({ quizData }) {
  const { request } = useAuth();
  const { startQuiz, starting, error: startError } = useStartQuiz();
  const { quiz, questions, source } = quizData;
  usePageTitle(`Quiz: ${quiz.topic}`);

  const [answers, setAnswers] = useState({});   // { questionId: chosenIndex }
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const allAnswered = Object.keys(answers).length === questions.length;

  async function handleSubmit() {
    setSubmitting(true);
    setError('');
    try {
      const payload = questions.map((q) => ({ question_id: q.id, answer_index: answers[q.id] }));
      setResult(await request(`/api/quizzes/${quiz.id}/submit`, {
        method: 'POST',
        body: { answers: payload }
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <>
        <h1 className="page-title"><span>{quiz.topic}: {result.score}%</span></h1>
        <p className="muted">{result.correct} of {result.total} correct</p>

        <div className="stack">
          {result.review.map((r, n) => (
            <div key={r.question_id} className="panel question">
              <p><strong>{n + 1}. {r.prompt}</strong></p>
              {r.choices.map((c, i) => {
                // A text label as well as a color, so the result does not depend on color alone
                let cls = 'choice';
                let tag = '';
                if (i === r.correct_answer) {
                  cls += ' correct';
                  tag = i === r.your_answer ? 'Your answer: correct' : 'Correct answer';
                } else if (i === r.your_answer) {
                  cls += ' wrong';
                  tag = 'Your answer: wrong';
                }
                return (
                  <div key={i} className={cls}>
                    {tag && <span className="choice-tag">{tag}</span>}
                    {c}
                  </div>
                );
              })}
              {r.explanation && (
                <div className="explain">
                  <strong>{r.correct ? 'Why this is right: ' : 'Why you missed it: '}</strong>
                  {r.explanation}
                </div>
              )}
            </div>
          ))}
        </div>

        <StudyLinks resources={result.resources} />

        {startError && <p className="error" role="alert">{startError}</p>}
        <div className="row-gap">
          <button className="btn" disabled={starting} onClick={() => startQuiz(quiz.topic_id)}>
            {starting ? 'Generating…' : 'Try another quiz on this topic'}
          </button>
          <Link to="/" className="btn btn-quiet">Back to Home</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title"><span>{quiz.topic}</span></h1>
      <p className="muted">Difficulty: {quiz.difficulty}</p>
      <AiNotice>{SOURCE_LABEL[source] || SOURCE_LABEL.gemini}. AI can make mistakes, so check anything suspicious against your class notes.</AiNotice>

      <div className="stack">
        {questions.map((q, n) => (
          <fieldset key={q.id} className="panel question">
            <legend>{n + 1}. {q.prompt}</legend>
            {q.choices.map((c, i) => (
              <label key={i} className={`choice selectable ${answers[q.id] === i ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name={`q-${q.id}`}
                  checked={answers[q.id] === i}
                  onChange={() => setAnswers({ ...answers, [q.id]: i })}
                />
                {c}
              </label>
            ))}
          </fieldset>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={!allAnswered || submitting} onClick={handleSubmit}>
        {submitting ? 'Scoring…' : allAnswered ? 'Submit answers' : `Answer all questions (${Object.keys(answers).length}/${questions.length})`}
      </button>
    </>
  );
}
