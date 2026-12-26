import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

export const button = cva(
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-center font-semibold transition-colors disabled:opacity-55',
  { variants: { variant: {
    primary: 'bg-purple text-white hover:bg-purple-deep',
    quiet: 'bg-lavender-soft text-purple-deep hover:bg-lavender/60',
    outline: 'border border-lavender bg-paper text-ink hover:border-purple',
    text: 'px-2 text-purple-deep underline-offset-4 hover:underline',
  }, full: { true: 'w-full' } }, defaultVariants: { variant: 'primary' } });
type BV = VariantProps<typeof button>;

export function Button({ variant, full, busy, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & BV & { busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={cn(button({ variant, full }), className)}>
    {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}{children}</button>;
}
export function LinkButton({ to, variant, full, className, children }: { to: string; className?: string; children: ReactNode } & BV) {
  return <Link to={to} className={cn(button({ variant, full }), className)}>{children}</Link>;
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block font-semibold">{label}</span>{children}
    {hint && <span className="mt-1.5 block text-[0.95rem] text-muted">{hint}</span>}</label>;
}
export const inputClass = 'block min-h-12 w-full rounded-xl border border-[#b9a9cf] bg-paper px-4 py-2.5 text-ink placeholder:text-muted/80 focus:border-purple focus:outline-none focus:ring-2 focus:ring-lavender';

export function Bar({ value, label, tone = 'purple', className }: { value: number; label: string; tone?: 'purple' | 'peach' | 'sage'; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className={cn('h-2 overflow-hidden rounded-full bg-lavender-soft', className)}>
    <div className={cn('h-full rounded-full transition-[width] duration-500', { 'bg-purple': tone === 'purple', 'bg-peach': tone === 'peach', 'bg-sage': tone === 'sage' })} style={{ width: `${v}%` }} /></div>;
}
export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div role="status" className="grid min-h-[50vh] place-items-center text-muted"><span className="flex items-center gap-3"><Loader2 className="size-5 animate-spin" aria-hidden />{label}…</span></div>;
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return <div role="alert" className="mx-auto max-w-md py-16 text-center">
    <h2 className="text-xl font-semibold">That didn’t load</h2>
    <p className="mt-2 text-muted">{error instanceof Error ? error.message : 'Something went wrong.'}</p>
    {retry && <Button variant="quiet" className="mt-5" onClick={retry}>Try again</Button>}</div>;
}
export function InlineError({ error }: { error: unknown }) {
  return error ? <p role="alert" className="rounded-xl bg-peach-soft px-4 py-3 text-peach-ink">{error instanceof Error ? error.message : 'Something went wrong. Please try again.'}</p> : null;
}
/** Renders **bold** and paragraph breaks from content records. */
export function Prose({ text, className }: { text: string; className?: string }) {
  return <div className={cn('space-y-3', className)}>{text.split(/\n+/).filter(Boolean).map((p, i) => <p key={i}>
    {p.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith('**') ? <strong key={j} className="font-bold">{s.slice(2, -2)}</strong> : s)}</p>)}</div>;
}
