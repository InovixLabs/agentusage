'use client';
import { useEffect, useId, useState } from 'react';
import { isProfession, PROFESSIONS, PROFESSIONS_SOURCE, searchProfessions } from '@/lib/professions';
import { Icon, ProfessionIcon } from './ui';

/** Searchable profession dropdown (ARIA combobox). `value` is a key from lib/professions.ts or '' for none. */
export function ProfessionPicker({ id, value, onChange, describedBy }: { id: string; value: string; onChange: (key: string) => void; describedBy?: string }) {
  const listId = useId();
  const [query, setQuery] = useState<string | null>(null); // null: not typing, the box shows the chosen label
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = searchProfessions(query ?? '');
  const optId = (k: string) => `${listId}-${k}`;
  const chosen = isProfession(value) ? PROFESSIONS[value] : null;

  useEffect(() => { if (open && list[active]) document.getElementById(optId(list[active]))?.scrollIntoView({ block: 'nearest' }); });

  const pick = (k: string) => { onChange(k); setQuery(null); setOpen(false); };
  // Opening starts a fresh search (the current pick moves to the placeholder), so typing never appends to its label.
  const show = () => { setQuery(''); setActive(Math.max(0, searchProfessions('').indexOf(value as never))); setOpen(true); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) show(); else setActive((a) => Math.min(a + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (!open) show(); else setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); if (list[active]) pick(list[active]); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); setQuery(null); }
  };

  return (
    <div className="col" style={{ gap: 6, maxWidth: 360 }}>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 11, top: 12, color: chosen && query === null ? 'var(--accent)' : 'var(--ink-faint)', pointerEvents: 'none', display: 'flex' }}>
          {chosen && query === null ? <ProfessionIcon profession={value} /> : <Icon name="search" />}
        </span>
        <input id={id} className="input full" role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={open && list[active] ? optId(list[active]) : undefined} aria-describedby={describedBy}
          autoComplete="off" spellCheck={false} placeholder={chosen?.label ?? 'Search, e.g. developer, DevOps, UI/UX'}
          value={query ?? chosen?.label ?? ''} style={{ paddingLeft: 34, paddingRight: chosen ? 38 : 10 }}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onFocus={() => show()} onClick={() => !open && show()} onKeyDown={onKey}
          onBlur={() => { setOpen(false); setQuery(null); }} />
        {chosen && (
          <button type="button" className="btn btn-plain" aria-label="Clear profession" onClick={() => pick('')}
            style={{ position: 'absolute', right: 2, top: 2, width: 36, height: 36, padding: 0, justifyContent: 'center' }}>
            <Icon name="close" size={14} />
          </button>
        )}
        {open && (
          <ul id={listId} role="listbox" aria-label="Professions" className="card"
            style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 30, maxHeight: 280, overflowY: 'auto', margin: 0, padding: 6, listStyle: 'none' }}>
            {list.map((k, i) => (
              <li key={k} id={optId(k)} role="option" aria-selected={k === value}
                // mousedown, not click: picking must happen before the input's blur closes the list.
                onMouseDown={(e) => { e.preventDefault(); pick(k); }} onMouseEnter={() => setActive(i)}
                style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, padding: '0 10px', borderRadius: 6, cursor: 'pointer', fontSize: 14,
                  background: i === active ? 'var(--bg-subtle)' : undefined, color: k === value ? 'var(--accent)' : 'var(--ink)' }}>
                <span style={{ color: k === value ? 'var(--accent)' : 'var(--ink-muted)', display: 'flex' }}><ProfessionIcon profession={k} /></span>
                <span style={{ flex: 1 }}>{PROFESSIONS[k].label}</span>
                {k === value && <Icon name="check" size={14} />}
              </li>
            ))}
            {!list.length && <li className="muted" style={{ padding: '8px 10px', fontSize: 14 }}>No match. Pick “Other”, or add yours on GitHub.</li>}
          </ul>
        )}
      </div>
      <span className="cap">Missing yours? <a href={PROFESSIONS_SOURCE} target="_blank" rel="noopener">Add it on GitHub</a>, it's one line.</span>
    </div>
  );
}
