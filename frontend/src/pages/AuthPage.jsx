import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { usePageTitle } from '../usePageTitle';
import AiNotice from '../components/AiNotice';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  usePageTitle(isRegister ? 'Sign up' : 'Log in');
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const mismatch = isRegister && form.confirm !== '' && form.confirm !== form.password;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (isRegister && form.password !== form.confirm) {
      setError('The two passwords do not match. Type the same password in both boxes.');
      return;
    }
    setLoading(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password, form.confirm);
      else await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <section className="auth-intro">
        <h1 className="page-title"><span>Synchronizing with your study progress.</span></h1>
        <p className="lead">
          Pick your Brooklyn College courses, take short quizzes on each topic, and see what to review
          after every attempt.
        </p>
        <AiNotice />
      </section>

      <section className="panel auth-card" aria-labelledby="auth-heading">
        <h2 id="auth-heading">{isRegister ? 'Create your account' : 'Welcome back'}</h2>
        <form onSubmit={handleSubmit} noValidate={false}>
          {isRegister && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" name="name" autoComplete="name" value={form.name} onChange={update} required />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" minLength={8}
                   autoComplete={isRegister ? 'new-password' : 'current-password'}
                   aria-describedby={isRegister ? 'pw-hint' : undefined}
                   value={form.password} onChange={update} required />
            {isRegister && <p id="pw-hint" className="hint">At least 8 characters.</p>}
          </div>
          {isRegister && (
            <div className="field">
              <label htmlFor="confirm">Confirm password</label>
              <input id="confirm" name="confirm" type="password" autoComplete="new-password"
                     aria-invalid={mismatch} aria-describedby={mismatch ? 'confirm-error' : undefined}
                     value={form.confirm} onChange={update} required />
              {mismatch && <p id="confirm-error" className="error" role="alert">Passwords do not match yet.</p>}
            </div>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-block" disabled={loading}>
            {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p className="muted switch">
          {isRegister
            ? <>Already have an account? <Link to="/login">Log in</Link></>
            : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </section>
    </div>
  );
}
