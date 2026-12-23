import { useState, type FormEvent } from 'react';
import { Button, Field, InlineError, inputClass } from '../components/ui';
import { resetPassword, signIn, signInDemo, signUp } from '../services/auth';

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setError(null); try { await fn(); } catch (e) { setError(e); } finally { setBusy(false); } };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const v = (k: string) => String(f.get(k) ?? '').trim();
    void run(async () => {
      if (mode === 'in') return signIn(v('email'), v('password'));
      if (mode === 'up') return signUp(v('email'), v('password'), v('name'), v('code'));
      return resetPassword(v('email'), v('password'), v('code'));
    });
  };
  return <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
    <div className="relative h-[34dvh] lg:h-auto"><img src="/art/hero.webp" alt="A grey cat in a peach beret painting at a desk by a window at dusk" className="absolute inset-0 size-full object-cover object-[50%_42%]" /></div>
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-6 py-8">
      <h1 className="text-[2.1rem] font-extrabold leading-[1.05] sm:text-5xl">Christa Becomes a Nerd</h1>
      <p className="mt-3 text-muted">One small topic a day, all the way to the Class 12 boards.</p>
      <form onSubmit={submit} className="mt-7 space-y-4" key={mode}>
        {mode === 'up' && <Field label="Your name"><input name="name" required maxLength={60} autoComplete="given-name" className={inputClass} /></Field>}
        <Field label="Email"><input name="email" type="email" required autoComplete="email" className={inputClass} /></Field>
        <Field label={mode === 'forgot' ? 'New password' : 'Password'} hint={mode === 'in' ? undefined : 'At least 8 characters.'}><input name="password" type="password" required minLength={mode === 'in' ? 1 : 8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className={inputClass} /></Field>
        {(mode === 'forgot' || (mode === 'up' && !import.meta.env.DEV)) && <Field label={mode === 'up' ? 'Invite code' : 'Owner code'} hint={mode === 'up' ? 'From the person who set up this app.' : 'Ask the person who set up this app to type it in.'}><input name="code" type="password" required autoComplete="off" className={inputClass} /></Field>}
        <InlineError error={error} />
        <Button type="submit" full busy={busy}>{{ in: 'Sign in', up: 'Create account', forgot: 'Save new password' }[mode]}</Button>
      </form>
      <div className="mt-3 flex flex-wrap justify-between">
        <Button variant="text" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(null); }}>{mode === 'in' ? 'Create an account' : 'Back to sign in'}</Button>
        {mode === 'in' && <Button variant="text" onClick={() => { setMode('forgot'); setError(null); }}>Forgot password</Button>}
      </div>
      {import.meta.env.DEV && <div className="mt-6 border-t border-line pt-5">
        <p className="text-[0.95rem] text-muted">Development preview: open a ready-made account.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Button variant="outline" disabled={busy} onClick={() => run(() => signInDemo('student'))}>Student</Button>
          <Button variant="outline" disabled={busy} onClick={() => run(() => signInDemo('reviewer'))}>Teacher review</Button>
        </div></div>}
    </div>
  </main>;
}
