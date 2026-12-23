import { useState } from 'react';
import { Button, Field, InlineError, LinkButton, inputClass } from '../components/ui';
import { setPassword } from '../services/auth';
export default function ResetPassword() {
  const [done, setDone] = useState(false); const [error, setError] = useState<unknown>(null); const [busy, setBusy] = useState(false);
  return <main className="mx-auto max-w-md px-6 py-16"><h1 className="text-3xl font-bold">Choose a new password</h1>
    {done ? <><p className="mt-4 text-muted">Your password is changed.</p><LinkButton to="/" className="mt-6">Continue</LinkButton></> :
      <form className="mt-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(null); try { await setPassword(String(new FormData(e.currentTarget).get('password'))); setDone(true); } catch (x) { setError(x); } finally { setBusy(false); } }}>
        <Field label="New password" hint="At least 8 characters."><input name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} /></Field>
        <InlineError error={error} /><Button type="submit" full busy={busy}>Save password</Button></form>}
  </main>;
}
