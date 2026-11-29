/** Form controls shared by the simulators. Display only: no calculation happens here. */
import type { ComponentChildren } from 'preact';
import type { FieldDefault } from '../../lib/simulator/ai-vendors.ts';

const inputClass =
  'w-full rounded-md border bg-white px-2 py-1.5 text-sm tabular-nums dark:bg-slate-900';

export function Section({ title, children, id }: { title: string; children: ComponentChildren; id?: string }) {
  return (
    <fieldset id={id} class="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
      <legend class="px-1 text-sm font-semibold">{title}</legend>
      <div class="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** "source · as of" line, or the reason why a value must be entered. */
export function SourceNote({ value, def, onReset }: { value: number | null; def?: FieldDefault; onReset?: () => void }) {
  if (!def) return null;
  if (def.value === null) {
    const tone = value === null ? 'text-amber-800 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400';
    return <p class={`mt-1 text-xs ${tone}`}>{def.note ?? 'Not public: enter your own value.'}</p>;
  }
  const isDefault = value === def.value;
  return (
    <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
      {!isDefault && <>Your value (default {def.value}). </>}
      {def.source ? (
        <a href={def.source} target="_blank" rel="noopener" class="underline">source</a>
      ) : (
        def.note
      )}
      {def.as_of && <> · as of {def.as_of}</>}
      {!isDefault && onReset && (
        <button type="button" onClick={onReset} class="ml-2 underline no-print">Reset</button>
      )}
    </p>
  );
}

interface NumberFieldProps {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  /** Allow an empty value (null). Otherwise empty means 0. */
  nullable?: boolean;
  min?: number;
  max?: number;
  step?: number | 'any';
  suffix?: string;
  help?: string;
  /** Highlight as a required input that is still empty. */
  required?: boolean;
  def?: FieldDefault;
  /** Display multiplier: 100 for percentages stored as fractions. */
  scale?: number;
}

export function NumberField({ id, label, value, onChange, nullable, min = 0, max, step = 'any', suffix, help, required, def, scale = 1 }: NumberFieldProps) {
  const shown = value === null ? '' : String(Math.round(value * scale * 1e6) / 1e6);
  const missing = required && value === null;
  return (
    <div class="min-w-0">
      <label for={id} class="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
        {missing && <span class="ml-1 font-semibold text-amber-800 dark:text-amber-300">(required)</span>}
      </label>
      <div class="mt-1 flex items-center gap-1">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={shown}
          min={min}
          max={max}
          step={step}
          aria-describedby={help ? `${id}-help` : undefined}
          aria-invalid={missing ? 'true' : undefined}
          class={`${inputClass} ${missing ? 'border-amber-500 ring-2 ring-amber-300 dark:ring-amber-700' : 'border-slate-300 dark:border-slate-700'}`}
          onInput={(e) => {
            const raw = (e.currentTarget as HTMLInputElement).value;
            if (raw === '') return onChange(nullable ? null : 0);
            const v = Number(raw);
            if (Number.isFinite(v)) onChange(v / scale);
          }}
        />
        {suffix && <span class="shrink-0 text-xs text-slate-500 dark:text-slate-400">{suffix}</span>}
      </div>
      {help && <p id={`${id}-help`} class="mt-1 text-xs text-slate-500 dark:text-slate-400">{help}</p>}
      <SourceNote value={value} def={def} onReset={def && def.value !== null ? () => onChange(def.value) : undefined} />
    </div>
  );
}

export function SelectField<T extends string>({ id, label, value, options, onChange }: {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div class="min-w-0">
      <label for={id} class="block text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value as T)}
        class={`${inputClass} mt-1 border-slate-300 dark:border-slate-700`}
      >
        {options.map((o) => <option value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Toggle({ id, label, checked, onChange, help }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; help?: string }) {
  return (
    <div class="flex items-start gap-2">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange((e.currentTarget as HTMLInputElement).checked)} class="mt-0.5 h-4 w-4 accent-ai-600" />
      <label for={id} class="text-sm">
        {label}
        {help && <span class="block text-xs text-slate-500 dark:text-slate-400">{help}</span>}
      </label>
    </div>
  );
}
