import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { usePageTitle } from '../usePageTitle';

const PAGE_SIZE = 60;
// "CISC 3130", "cisc3130" and "CISC. 3130" should all find the same course
const squash = (text) => text.toLowerCase().replace(/[.\s]+/g, '');

export default function Courses() {
  usePageTitle('Courses');
  const { request } = useAuth();
  const [all, setAll] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(null);        // id of the course being saved
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [department, setDepartment] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [onlyAdded, setOnlyAdded] = useState(false);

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

  const departments = useMemo(
    () => (all ? [...new Set(all.map((c) => c.department).filter(Boolean))].sort() : []),
    [all]
  );

  if (!all) return error ? <p className="error" role="alert">{error}</p> : <p className="muted" role="status">Loading…</p>;

  const q = squash(filter);
  const matches = all.filter((c) =>
    (!department || c.department === department) &&
    (!onlyAdded || picked.has(c.id)) &&
    (!q || squash(`${c.code} ${c.name} ${c.department || ''}`).includes(q))
  );
  const shown = matches.slice(0, limit);
  const narrowed = Boolean(q || department || onlyAdded);

  function change(setter) {
    return (e) => { setter(e.target.value); setLimit(PAGE_SIZE); };
  }

  return (
    <>
      <h1 className="page-title"><span>Courses</span></h1>
      <p className="lead">
        Every Brooklyn College undergraduate course is here. Add the ones you are taking and only those show up on your Home page.
      </p>

      <div className="toolbar">
        <div className="filters">
          <label htmlFor="course-search" className="sr-only">Search courses</label>
          <input id="course-search" type="search" className="search"
                 placeholder="Search by code or title, like CISC 3130"
                 value={filter} onChange={change(setFilter)} />
          <label htmlFor="course-dept" className="sr-only">Department</label>
          <select id="course-dept" className="select" value={department} onChange={change(setDepartment)}>
            <option value="">All departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <label className="check">
            <input type="checkbox" checked={onlyAdded}
                   onChange={(e) => { setOnlyAdded(e.target.checked); setLimit(PAGE_SIZE); }} />
            My courses only
          </label>
        </div>
        <p className="muted" role="status">{picked.size} added · {matches.length} of {all.length} courses shown</p>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {matches.length === 0 && (
        <p className="muted">
          {onlyAdded && !filter && !department
            ? 'You have not added any courses yet. Clear “My courses only” to browse the catalog.'
            : `No course matches${filter ? ` “${filter}”` : ' these filters'}. Try a course code like CISC 3130, or a word from the title, or choose All departments.`}
        </p>
      )}

      <ul className="course-list">
        {shown.map((c) => {
          const isPicked = picked.has(c.id);
          return (
            <li key={c.id} className={isPicked ? 'course-row is-picked' : 'course-row'}>
              <div className="course-info">
                <span className="course-code">{c.code}</span>
                <span className="course-name">{c.name}</span>
                {c.department && <span className="course-dept">{c.department}{c.credits ? ` · ${c.credits} cr` : ''}</span>}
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

      {matches.length > shown.length && (
        <div className="more">
          <p className="muted">
            Showing {shown.length} of {matches.length}.{!narrowed && ' Search or pick a department to find your course faster.'}
          </p>
          <button className="btn btn-quiet" onClick={() => setLimit(limit + PAGE_SIZE)}>Show 60 more</button>
        </div>
      )}
    </>
  );
}
