/** Copies a text (e.g. a citation) to the clipboard. */
import { useState } from 'preact/hooks';

export default function CopyButton({ text, label = 'Copy citation' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('error');
    }
    setTimeout(() => setState('idle'), 2500);
  };
  return (
    <button
      type="button"
      onClick={copy}
      class="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
    >
      <span aria-hidden="true">⧉</span>
      <span aria-live="polite">{state === 'copied' ? 'Copied!' : state === 'error' ? 'Copy failed — select the text below' : label}</span>
    </button>
  );
}
