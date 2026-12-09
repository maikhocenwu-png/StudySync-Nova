import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Navbar() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand"><span className="brand-mark" aria-hidden="true" />StudySync Nova</Link>
        {token ? (
          <>
            <nav className="nav-links" aria-label="Main">
              <NavLink to="/" end>Home</NavLink>
              <NavLink to="/courses" end>Courses</NavLink>
              <NavLink to="/progress">Progress</NavLink>
              <NavLink to="/settings">Settings</NavLink>
            </nav>
            <div className="nav-user">
              <span className="nav-name">{user?.name}</span>
              <button className="btn btn-quiet" onClick={handleLogout}>Log out</button>
            </div>
          </>
        ) : (
          <nav className="nav-links" aria-label="Account">
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Sign up</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
        )}
      </div>
    </header>
  );
}
