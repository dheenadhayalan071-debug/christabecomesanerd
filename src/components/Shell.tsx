import { BookOpen, Home, MessageCircle, PencilLine, Trophy, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { cn } from '../lib/utils';

const NAV = [
  { to: '/studio', label: 'Home', icon: Home, match: /^\/(studio|progress)/ },
  { to: '/learn', label: 'Learn', icon: BookOpen, match: /^\/(learn|topic|recall)/ },
  { to: '/practice', label: 'Practice', icon: PencilLine, match: /^\/(practice|result)/ },
  { to: '/rewards', label: 'Rewards', icon: Trophy, match: /^\/rewards/ },
  { to: '/profile', label: 'Profile', icon: UserRound, match: /^\/(profile|review)/ },
];
export function Shell() {
  const { pathname } = useLocation();
  return <div className="min-h-dvh lg:pl-60">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-paper focus:p-3">Skip to content</a>
    <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5 lg:hidden">
      <Link to="/" className="flex min-h-11 items-center font-display text-lg font-bold leading-none">Christa Becomes a Nerd</Link>
      <Link to="/tutor" className="flex min-h-11 items-center gap-2 rounded-xl px-2 font-semibold text-purple-deep"><MessageCircle className="size-5" aria-hidden />Tutor</Link>
    </header>
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-60 lg:border-r lg:border-t-0 lg:px-4 lg:py-8">
      <Link to="/" className="mb-8 hidden px-3 font-display text-xl font-bold leading-tight lg:block">Christa Becomes a Nerd</Link>
      <ul className="mx-auto grid max-w-md grid-cols-5 lg:block lg:space-y-1">
        {NAV.map(({ to, label, icon: Icon, match }) => { const on = match.test(pathname); return <li key={to}>
          <NavLink to={to} aria-current={on ? 'page' : undefined} className={cn('flex min-h-16 flex-col items-center justify-center gap-1 text-sm lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:text-base', on ? 'font-bold text-purple-deep lg:bg-lavender-soft' : 'text-muted hover:text-ink')}>
            <Icon className="size-[22px]" strokeWidth={on ? 2.4 : 1.9} aria-hidden />{label}</NavLink></li>; })}
        <li className="hidden lg:block"><NavLink to="/tutor" className={({ isActive }) => cn('flex min-h-12 items-center gap-3 rounded-xl px-3', isActive ? 'bg-lavender-soft font-bold text-purple-deep' : 'text-muted hover:text-ink')}><MessageCircle className="size-[22px]" aria-hidden />Tutor</NavLink></li>
      </ul>
    </nav>
    <main id="main" className="mx-auto max-w-3xl px-5 pb-28 pt-2 lg:pb-16 lg:pt-10"><Outlet /></main>
    <ScrollRestoration />
  </div>;
}
