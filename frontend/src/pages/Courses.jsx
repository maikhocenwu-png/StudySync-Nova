import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { usePageTitle } from '../usePageTitle';

export default function Courses() {
  usePageTitle('Courses');
  const { request } = useAuth();
  const [all, setAll] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(null);        // id of the course being saved
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([request('/api/courses'), request('/api/courses/mine')])
      .then(([a, m]) => {
        if (cancelled) return;
        setAll(a);
        setPicked(new Set(m.map((c) => c.id)));
      })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [request]);

  async function toggle(course) {
    const isPicked = picked.has(course.id);
    setBusy(course.id);
    setError('');
    try {
      await request(`/api/courses/${course.id}/enroll`, { method: isPicked ? 'DELETE' : 'POST' });
      const next = new Set(picked);
      if (isPicked) next.delete(course.id); else next.add(course.id);
      setPicked(next);
    } catch (err) {
      setError(`Could not ${isPicked ? 'remove' : 'add'} ${course.code}. ${err.message}`);
    } finally {
      setBusy(null);
    }
  }

  if (!all) return error ? <p className="error" role="alert">{error}</p> : <p className="muted" role="status">Loading…</p>;

  const q = filter.trim().toLowerCase();
  const shown = all.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(q));

  return (
    <>
      <h1 className="page-title"><span>Courses</span></h1>
      <p className="lead">Add the courses you are taking. Only those show up on your Home page.</p>

      <div className="toolbar">
        <label htmlFor="course-search" className="sr-only">Search courses</label>
        <input id="course-search" type="search" className="search"
               placeholder="Search, like 3130 or Operating"
               value={filter} onChange={(e) => setFilter(e.target.value)} />
        <p className="muted" role="status">{picked.size} of {all.length} added</p>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {shown.length === 0 && <p className="muted">No course matches “{filter}”. Try just the course number.</p>}

      <ul className="course-list">
        {shown.map((c) => {
          const isPicked = picked.has(c.id);
          return (
            <li key={c.id} className={isPicked ? 'course-row is-picked' : 'course-row'}>
              <div className="course-info">
                <span className="course-code">{c.code}</span>
                <span className="course-name">{c.name}</span>
              </div>
              <div className="course-actions">
                {isPicked && <Link to={`/courses/${c.id}`}>Open</Link>}
                <button
                  className={isPicked ? 'btn btn-quiet' : 'btn btn-small'}
                  disabled={busy === c.id}
                  aria-label={`${isPicked ? 'Remove' : 'Add'} ${c.code} ${c.name}`}
                  onClick={() => toggle(c)}
                >
                  {busy === c.id ? 'Saving…' : isPicked ? 'Remove' : 'Add'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
