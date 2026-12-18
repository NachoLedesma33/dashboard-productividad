import { memo, useCallback, useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCalendarStore } from '@/store/calendarStore';
import type { CalendarEvent, CalendarEventCategory } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StyleIcon } from '@/components/ui/StyleIcon';
import { useAppearance } from '@/hooks/useAppearance';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];
const EMPTY_EVENTS: CalendarEvent[] = [];
const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const CATS: CalendarEventCategory[] = ['tarea', 'examen', 'medico', 'reunion', 'personal', 'otro'];
const C = {
  tarea: { l: 'T', name: 'Tarea', c: 'var(--ui-accent)' },
  examen: { l: 'E', name: 'Examen', c: 'var(--ui-priority-high)' },
  medico: { l: 'M', name: 'Médico', c: 'var(--ui-success)' },
  reunion: { l: 'R', name: 'Reunión', c: 'var(--ui-info)' },
  personal: { l: 'P', name: 'Personal', c: 'var(--ui-priority-medium)' },
  otro: { l: 'O', name: 'Otro', c: 'var(--ui-text-muted)' },
};

function getDM(y: number, m: number) { return new Date(y, m + 1, 0).getDate(); }
function getFD(y: number, m: number) { const d = new Date(y, m, 1).getDay(); return d === 0 ? 6 : d - 1; }
function isT(y: number, m: number, d: number) { const n = new Date(); return n.getFullYear() === y && n.getMonth() === m && n.getDate() === d; }
function isP(y: number, m: number, d: number) { const dt = new Date(y, m, d); dt.setHours(23, 59, 59, 999); const t = new Date(); t.setHours(0, 0, 0, 0); return dt < t; }

const DayCell = memo(function DayCell({ day, year, month, events, style, onClick, onHoverStart, onHoverEnd }: { day: number; year: number; month: number; events: CalendarEvent[]; style: string; onClick: (day: number) => void; onHoverStart: (day: number, rect: DOMRect) => void; onHoverEnd: () => void }) {
  const p = isP(year, month, day), t = isT(year, month, day);
  const cellShape =
    style === 'brutal'
      ? 'rounded-none border border-[var(--ui-border)]'
      : style === 'terminal' || style === 'blueprint' || style === 'editorial' || style === 'noir'
        ? 'rounded-none border border-[var(--ui-border)]/70'
        : style === 'pop'
          ? 'rounded-2xl border border-[var(--ui-border)]'
          : style === 'glass'
            ? 'rounded-xl border border-white/10'
            : 'rounded-lg';

  return (
    <button
      type="button"
      onClick={() => onClick(day)}
      onMouseEnter={e => { if (events.length > 0 && !p) onHoverStart(day, e.currentTarget.getBoundingClientRect()); }}
      onMouseLeave={onHoverEnd}
      onFocus={e => { if (events.length > 0 && !p) onHoverStart(day, e.currentTarget.getBoundingClientRect()); }}
      onBlur={onHoverEnd}
      aria-current={t ? 'date' : undefined}
      aria-label={`${day} de ${MONTH_NAMES[month]} de ${year}${events.length > 0 ? `, ${events.length} ${events.length === 1 ? 'evento' : 'eventos'}` : ''}${p ? ', pasado' : ''}`}
      className={cn(
        'relative w-full h-[clamp(52px,6vw,78px)] flex flex-col items-center justify-center cursor-pointer transition-colors hover:bg-[var(--ui-accent-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        cellShape,
        p && 'opacity-40',
        t && 'ring-2 ring-[var(--ui-accent)]',
      )}
      style={{ background: t ? 'var(--ui-accent-soft)' : 'var(--ui-surface-2)' }}
    >
      <span className={cn(
        'text-sm font-semibold leading-none metric-number',
        style === 'terminal' && 'font-mono text-xs',
        p ? 'text-text-muted' : t ? 'text-accent' : 'text-text-primary',
      )}>{day}</span>
      {events.length > 0 && !p && (
        <div className="flex gap-0.5 mt-1">
          {events.slice(0, 3).map(e => (
            <div key={e.id} className={cn('w-1.5 h-1.5', style === 'brutal' || style === 'terminal' || style === 'blueprint' ? 'rounded-none' : 'rounded-full')} style={{ backgroundColor: C[e.category].c }} />
          ))}
        </div>
      )}
      {p && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 40 40">
          <line x1="12" y1="12" x2="28" y2="28" stroke="var(--ui-danger)" strokeWidth={style === 'brutal' ? '3' : '1.75'} strokeLinecap={style === 'brutal' ? 'square' : 'round'} opacity="0.6" />
          <line x1="28" y1="12" x2="12" y2="28" stroke="var(--ui-danger)" strokeWidth={style === 'brutal' ? '3' : '1.75'} strokeLinecap={style === 'brutal' ? 'square' : 'round'} opacity="0.6" />
        </svg>
      )}
    </button>
  );
});

function DayDialog({ dateKey }: { dateKey: string }) {
  const [title, setTitle] = useState(''), [cat, setCat] = useState<CalendarEventCategory>('personal');
  const [editing, setEditing] = useState<string | null>(null), [editTitle, setEditTitle] = useState(''), [editCat, setEditCat] = useState<CalendarEventCategory>('personal');
  const { events, addEvent, deleteEvent, updateEvent } = useCalendarStore();
  const [d, m, y] = dateKey.split('-');
  const dayEvents = useMemo(() => events.filter(e => e.dateKey === dateKey), [events, dateKey]);

  const handleAdd = (e: React.FormEvent) => { e.preventDefault(); if (title.trim()) { addEvent(title.trim(), dateKey, cat); setTitle(''); setCat('personal'); } };
  const handleDelete = (id: string) => { deleteEvent(id); };
  const startEdit = (ev: CalendarEvent) => { setEditing(ev.id); setEditTitle(ev.title); setEditCat(ev.category); };
  const saveEdit = () => { if (editing && editTitle.trim()) { updateEvent(editing, { title: editTitle.trim(), category: editCat }); setEditing(null); } };
  const cancelEdit = () => { setEditing(null); };

  return (
    <div className="space-y-3">
      <p className="text-xs text-text-secondary text-center font-medium">{parseInt(d)} de {MONTH_NAMES[parseInt(m) - 1]} {y}</p>

      {dayEvents.length > 0 && (
        <div className="space-y-1.5 max-h-40 overflow-y-auto">
          {dayEvents.map(ev => (
            <div key={ev.id} className="flex items-center gap-2 p-1.5 rounded bg-surface-elevated">
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: C[ev.category].c }} />
              {editing === ev.id ? (
                <div className="flex-1 flex flex-col gap-1">
                  <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="h-6 text-[11px]" autoFocus />
                  <div className="flex gap-1 flex-wrap">
                    {CATS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditCat(c)}
                        aria-pressed={editCat === c}
                        aria-label={`Categoría ${C[c].name}`}
                        className={`px-1.5 py-0.5 text-[9px] rounded border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${editCat === c ? 'bg-accent text-[var(--ui-on-accent)] border-transparent' : 'border-border text-text-secondary'}`}
                      >
                        {C[c].name}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1 justify-end">
                    <Button variant="outline" onClick={cancelEdit} className="h-5 text-[9px]">Cancelar</Button>
                    <Button variant="ghost" onClick={saveEdit} className="h-5 text-[9px]">Guardar</Button>
                  </div>
                </div>
              ) : (
                <>
                  <span className="flex-1 text-[11px] text-text-primary truncate">{ev.title}</span>
                  <button type="button" onClick={() => startEdit(ev)} aria-label={`Editar evento ${ev.title}`} className="text-[9px] text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Editar</button>
                  <button type="button" onClick={() => handleDelete(ev.id)} aria-label={`Borrar evento ${ev.title}`} className="text-[9px] text-[var(--ui-danger)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Borrar</button>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="space-y-2 border-t border-border/30 pt-2">
        <p className="text-[10px] text-text-muted font-medium">Agregar nuevo</p>
        <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Evento" autoFocus className="h-7 text-xs" />
        <div className="flex flex-wrap gap-1">
          {CATS.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
              aria-label={`Categoría ${C[c].name}`}
              className={`px-2 py-1 text-[11px] rounded border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${cat === c ? 'bg-accent text-[var(--ui-on-accent)] border-transparent' : 'border-border text-text-secondary'}`}
            >
              {C[c].name}
            </button>
          ))}
        </div>
        <div className="flex gap-2 justify-end">
          <DialogClose asChild><Button variant="outline" type="button" className="h-6 text-[10px]">Cerrar</Button></DialogClose>
          <Button type="submit" variant="ghost" className="h-6 text-[10px]">Agregar</Button>
        </div>
      </form>
    </div>
  );
}

export const CalendarView = memo(function CalendarView() {
  const { style } = useAppearance();
  const n = new Date(), [y, setY] = useState(n.getFullYear()), [m, setM] = useState(n.getMonth()), [ad, setAd] = useState<string | null>(null);
  const events = useCalendarStore((s) => s.events);
  const fetchEvents = useCalendarStore((s) => s.fetchEvents);
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  const [hoverRect, setHoverRect] = useState<DOMRect | null>(null);
  useEffect(() => { fetchEvents(); }, [fetchEvents]);
  const dm = getDM(y, m), fd = getFD(y, m);
  const ebd = useMemo(() => {
    const o: Record<number, CalendarEvent[]> = {};
    for (const e of events) {
      const parts = e.dateKey.split('-');
      if (parts.length !== 3) continue;
      const ey = parseInt(parts[0], 10);
      const em = parseInt(parts[1], 10) - 1;
      const ed = parseInt(parts[2], 10);
      if (ey === y && em === m) {
        (o[ed] ||= []).push(e);
      }
    }
    return o;
  }, [events, y, m]);
  const handleSelectDay = useCallback((day: number) => {
    setAd(`${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }, [y, m]);
  const handleHoverStart = useCallback((day: number, rect: DOMRect) => {
    setHoverDay(day);
    setHoverRect(rect);
  }, []);
  const handleHoverEnd = useCallback(() => {
    setHoverDay(null);
    setHoverRect(null);
  }, []);
  const prev = () => setM(c => c === 0 ? (setY(p => p - 1), 11) : c - 1);
  const next = () => setM(c => c === 11 ? (setY(p => p + 1), 0) : c + 1);
  const prevLabel = `Mes anterior: ${MONTH_NAMES[m === 0 ? 11 : m - 1]} ${m === 0 ? y - 1 : y}`;
  const nextLabel = `Mes siguiente: ${MONTH_NAMES[m === 11 ? 0 : m + 1]} ${m === 11 ? y + 1 : y}`;
  const today = () => { const x = new Date(); setY(x.getFullYear()); setM(x.getMonth()); };

  const hoverEvents = hoverDay ? (ebd[hoverDay] || []) : [];

  return (
    <div className="relative flex flex-col w-full pt-1 overflow-x-hidden">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <StyleIcon name="calendar" className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-bold text-text-primary">Calendario</h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={prev} className="w-7 h-7 rounded bg-surface-elevated hover:text-accent flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" aria-label={prevLabel}>
            <StyleIcon name="prev" className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="text-xs font-bold font-display text-text-primary min-w-[74px] text-center">{MONTH_NAMES[m]} {y}</span>
          {!isT(y, m, 1) && <button onClick={today} className="text-[10px] text-text-primary px-2 py-0.5 rounded bg-accent-soft font-semibold">Hoy</button>}
          <button type="button" onClick={next} className="w-7 h-7 rounded bg-surface-elevated hover:text-accent flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" aria-label={nextLabel}>
            <StyleIcon name="next" className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((d, i) => (
          <div key={d} className={`text-center text-[10px] font-semibold py-1 ${i >= 5 ? 'text-priority-medium/70' : 'text-text-muted'}`}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {[...Array(fd)].map((_, i) => <div key={i} />)}
        {[...Array(dm)].map((_, i) => (
          <DayCell key={i} day={i + 1} year={y} month={m} events={ebd[i + 1] || EMPTY_EVENTS} style={style} onClick={handleSelectDay} onHoverStart={handleHoverStart} onHoverEnd={handleHoverEnd} />
        ))}
      </div>
      {/* Hover preview tooltip — portal to body to avoid clipping */}
      {hoverDay && hoverEvents.length > 0 && hoverRect && createPortal(
        <div
          className="fixed z-[9999] pointer-events-none"
          style={{
            left: `${hoverRect.left + hoverRect.width / 2}px`,
            top: `${hoverRect.top - 8}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="rounded-lg px-3 py-2 max-w-[200px] shadow-lg border border-border/40" style={{ background: 'var(--ui-surface)', boxShadow: 'var(--ui-shadow-elevated)' }}>
            <p className="text-[10px] font-bold text-text-primary mb-1">{hoverDay} de {MONTH_NAMES[m]}</p>
            <div className="space-y-1">
              {hoverEvents.map(ev => (
                <div key={ev.id} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: C[ev.category].c }} />
                  <span className="text-[10px] text-text-secondary truncate">{ev.title}</span>
                </div>
              ))}
            </div>
            {hoverEvents.length > 3 && (
              <p className="text-[9px] text-text-muted mt-1">+{hoverEvents.length - 3} más</p>
            )}
          </div>
        </div>,
        document.body
      )}
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 pt-2 border-t border-border/30">
        {CATS.map(c => (
          <div key={c} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: C[c].c }} />
            <span className="text-[11px] text-text-muted">{C[c].name}</span>
          </div>
        ))}
      </div>
      <Dialog open={!!ad} onOpenChange={o => !o && setAd(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Eventos del día</DialogTitle></DialogHeader>
          {ad && <DayDialog dateKey={ad} />}
        </DialogContent>
      </Dialog>
    </div>
  );
});
