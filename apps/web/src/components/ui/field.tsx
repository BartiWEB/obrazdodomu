import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  optional?: boolean;
}

/** Pole formularza: widoczna etykieta, podpowiedź i błąd pod polem powiązane przez aria-describedby. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(({ label, error, hint, optional, className, id, ...props }, ref) => {
  const auto = useId();
  const inputId = id ?? auto;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errId = error ? `${inputId}-err` : undefined;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 flex items-baseline justify-between text-sm">
        <span>{label}</span>
        {optional && <span className="text-xs text-muted">opcjonalnie</span>}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errId].filter(Boolean).join(' ') || undefined}
        className={cn(
          'h-12 w-full border bg-surface px-3.5 text-base text-fg placeholder:text-muted/70 transition-colors',
          'focus:border-brass focus:outline-none',
          error ? 'border-danger' : 'border-line hover:border-fg/40',
        )}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
Field.displayName = 'Field';
