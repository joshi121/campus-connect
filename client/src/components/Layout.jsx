import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const onDashboard = pathname.startsWith('/dashboard');

  return (
    <>
      <header className="topbar">
        <Link
          to={user ? '/dashboard' : '/'}
          className="brand"
          onClick={() => setMenuOpen(false)}
        >
          <span className="brand-mark">
            <Sparkles size={18} />
          </span>
          campus<span>connect</span>
        </Link>

        {!user && (
          <nav className="desktop-nav">
            <NavLink to="/explore">Explore fests</NavLink>
          </nav>
        )}

        <div className="nav-actions">
          {user && !onDashboard && (
            <Link className="btn btn-dark btn-sm" to="/dashboard">
              Dashboard <ArrowUpRight size={15} />
            </Link>
          )}
          {!user && (
            <>
              <Link className="login-link" to="/login">
                Log in
              </Link>
              <Link className="btn btn-dark btn-sm" to="/signup">
                Join CampusConnect <ArrowUpRight size={15} />
              </Link>
              <button
                className="icon-btn mobile-menu-btn"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Toggle navigation"
              >
                {menuOpen ? <X size={19} /> : <Menu size={19} />}
              </button>
            </>
          )}
        </div>
      </header>

      {!user && (
        <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
          <NavLink to="/explore" onClick={() => setMenuOpen(false)}>
            Explore fests
          </NavLink>
          <Link to="/login" onClick={() => setMenuOpen(false)}>
            Log in
          </Link>
          <Link to="/signup" onClick={() => setMenuOpen(false)}>
            Join CampusConnect
          </Link>
        </div>
      )}

      <main>{children}</main>

      <footer className="footer">
        <Link to={user ? '/dashboard' : '/'} className="brand">
          <span className="brand-mark">
            <Sparkles size={16} />
          </span>
          campus<span>connect</span>
        </Link>
        <span>Built for the people who make campus happen.</span>
        <span>© {new Date().getFullYear()} CampusConnect</span>
      </footer>
    </>
  );
}
