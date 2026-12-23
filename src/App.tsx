import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';
import { Shell } from './components/Shell';
import { ErrorState, LinkButton, Loading } from './components/ui';
import { useMe } from './hooks/data';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import { getToken, onAuthChange } from './services/auth';

const page = (load: () => Promise<{ default: React.ComponentType }>): ReactNode => { const P = lazy(load); return <Suspense fallback={<Loading />}><P /></Suspense>; };

function useSignedIn() {
  const [state, set] = useState<boolean | null>(null);
  const qc = useQueryClient();
  useEffect(() => {
    let was: string | null = null;
    const check = async () => { const t = await getToken(); if (was && !t) qc.clear(); was = t; set(!!t); };
    void check();
    return onAuthChange(() => void check());
  }, [qc]);
  return state;
}
function Guard({ needOnboarded = true }: { needOnboarded?: boolean }) {
  const me = useMe();
  useEffect(() => { document.documentElement.classList.toggle('calm', !!me.data?.reduceMotion); }, [me.data?.reduceMotion]);
  if (me.error) return <ErrorState error={me.error} retry={() => void me.refetch()} />;
  if (!me.data) return <Loading />;
  if (needOnboarded && !me.data.onboarded) return <Navigate to="/welcome" replace />;
  if (!needOnboarded && me.data.onboarded) return <Navigate to="/" replace />;
  return <Outlet />;
}
const NotFound = () => <div className="py-20 text-center"><h1 className="text-2xl font-bold">This page doesn’t exist</h1><LinkButton to="/" className="mt-6">Go home</LinkButton></div>;

const privateRouter = createBrowserRouter([
  { element: <Guard needOnboarded={false} />, children: [{ path: '/welcome', element: page(() => import('./pages/Onboarding')) }] },
  { path: '/reset', element: page(() => import('./pages/ResetPassword')) },
  { element: <Guard />, children: [
    { path: '/quiz/:id', element: page(() => import('./pages/Quiz')) },
    { path: '/exam/:id', element: page(() => import('./pages/Exam')) },
    { element: <Shell />, children: [
      { path: '/', element: <Dashboard /> },
      { path: '/learn', element: page(() => import('./pages/Subjects')) },
      { path: '/learn/:id', element: page(() => import('./pages/Subject')) },
      { path: '/topic/:id', element: page(() => import('./pages/Lesson')) },
      { path: '/recall/:id', element: page(() => import('./pages/Recall')) },
      { path: '/practice', element: page(() => import('./pages/Practice')) },
      { path: '/result/:id', element: page(() => import('./pages/Result')) },
      { path: '/tutor', element: page(() => import('./pages/Tutor')) },
      { path: '/rewards', element: page(() => import('./pages/Rewards')) },
      { path: '/progress', element: page(() => import('./pages/Progress')) },
      { path: '/profile', element: page(() => import('./pages/Profile')) },
      { path: '/review', element: page(() => import('./pages/Review')) },
      { path: '*', element: <NotFound /> },
    ] },
  ] },
]);
export function App() {
  const signedIn = useSignedIn();
  if (signedIn === null) return <Loading />;
  return signedIn ? <RouterProvider router={privateRouter} /> : <Login />;
}
