import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Layout from './components/Layout';
import Home from './pages/Home';
import Explore from './pages/Explore';
import { Login, Signup } from './pages/Auth';
import { AuthProvider, useAuth } from './context/AuthContext';

import './styles.css';

const Fest = lazy(() => import('./pages/Fest'));
const Dashboard = lazy(() => import('./pages/Dashboard'));

function Protected() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading-state">Getting your space ready…</div>;
  }

  return user ? <Dashboard /> : <Navigate to="/login" replace />;
}

function Shell() {
  return (
    <Layout>
      <Suspense fallback={<div className="loading-state">Loading…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/fest/:slug" element={<Fest />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<Protected />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  );
}
