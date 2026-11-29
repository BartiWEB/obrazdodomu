'use client';

import * as RadioGroup from '@radix-ui/react-radio-group';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface Option<T extends string> {
  value: T;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  /** Kolor próbki (np. rama). */
  swatch?: string;
}

interface OptionGroupProps<T extends string> {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<Option<T>>;
  columns?: 2 | 3 | 4;
  aside?: ReactNode;
}

/** Wybór opcji konfiguratora — dostępny z klawiatury (strzałki), z czytelnym stanem zaznaczenia. */
export function OptionGroup<T extends string>({ legend, value, onChange, options, columns = 3, aside }: OptionGroupProps<T>) {
  return (
    <fieldset className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <legend className="text-sm font-medium">{legend}</legend>
        {aside ? <span className="text-xs text-stone">{aside}</span> : null}
      </div>
      <RadioGroup.Root
        value={value}
        onValueChange={(v) => onChange(v as T)}
        aria-label={legend}
        className={cn('grid gap-2', { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[columns])}
      >
        {options.map((o) => (
          <RadioGroup.Item
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            className={cn(
              'group relative flex min-h-12 flex-col items-start justify-center border border-hairline bg-paper px-3 py-2 text-left transition-colors duration-200 ease-gallery',
              'hover:border-ink/40 data-[state=checked]:border-ink data-[state=checked]:bg-white',
              'disabled:cursor-not-allowed disabled:opacity-35',
            )}
          >
            <span className="flex items-center gap-2 text-sm">
              {o.swatch ? (
                <span
                  aria-hidden
                  className="inline-block h-3.5 w-3.5 border border-ink/20"
                  style={{ background: o.swatch === 'transparent' ? 'repeating-linear-gradient(45deg,#fff 0 2px,#E4E0D7 2px 4px)' : o.swatch }}
                />
              ) : null}
              {o.label}
            </span>
            {o.hint ? <span className="tabular text-xs text-stone">{o.hint}</span> : null}
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 scale-x-0 bg-brass transition-transform duration-300 ease-gallery group-data-[state=checked]:scale-x-100" />
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </fieldset>
  );
}
