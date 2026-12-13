import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowRight, CalendarDays, Check, ChevronDown, Compass, LogOut, MapPin, Moon, Plus, Search, Sparkles, Sun, Ticket, Trash2, UserRound, X } from 'lucide-react';
import { api, type Booking, type EventCancellationSummary, type EventItem, type Session } from './api';

const stored = localStorage.getItem('gather-session');
const initialSession: Session | null = stored ? JSON.parse(stored) : null;
const categories = ['All events', 'Concert', 'Conference', 'Sports', 'Theatre'];
const blankEvent = { eventCode: '', name: '', venue: '', category: 'concert', dateTime: '', ticketPrice: '', seatsAvailable: 100 };
const dateLabel = (value: string) => new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(value));
const timeLabel = (value: string) => new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
const money = (value: string | number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value));

export default function App() {
  const [session, setSession] = useState<Session | null>(initialSession);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<'events' | 'bookings'>('events');
  const [query, setQuery] = useState('');
  const [venueQuery, setVenueQuery] = useState('');
  const [category, setCategory] = useState('All events');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [bookingEventIds, setBookingEventIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'login' | 'event' | 'edit' | 'seats' | 'delete' | null>(session ? null : 'login');
  const [register, setRegister] = useState(false);
  const [eventForm, setEventForm] = useState({ ...blankEvent });
  const [editId, setEditId] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [managedEvent, setManagedEvent] = useState<EventItem | null>(null);
  const [seatCount, setSeatCount] = useState('');
  const [deleteSummary, setDeleteSummary] = useState<EventCancellationSummary | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('gather-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('gather-theme', theme);
  }, [theme]);

  const loadEvents = useCallback(async () => {
    if (!session) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set('name', query.trim());
    if (venueQuery.trim()) params.set('venue', venueQuery.trim());
    if (category !== 'All events') params.set('category', category.toLowerCase());
    if (startDate) params.set('startDate', new Date(startDate).toISOString());
    if (endDate) params.set('endDate', new Date(endDate).toISOString());
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    try { setEvents(await api<EventItem[]>(`/events/search?${params}`, {}, session.token)); }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not load events'); }
  }, [session, query, venueQuery, category, startDate, endDate, minPrice, maxPrice]);

  const loadBookings = useCallback(async () => {
    if (!session) return;
    try { setBookings(await api<Booking[]>('/bookings/me', {}, session.token)); }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not load bookings'); }
  }, [session]);

  useEffect(() => { void loadEvents(); }, [loadEvents]);
  useEffect(() => { if (session && tab === 'bookings') void loadBookings(); }, [session, tab, loadBookings]);
  const isAdmin = session?.user.role === 'ADMIN';
  const upcomingCount = events.length;
  const heroDate = useMemo(() => new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date()), []);

  const signIn = async (form: HTMLFormElement) => {
    setBusy(true); setError('');
    const data = new FormData(form);
    try {
      const result = await api<Session>(`/auth/${register ? 'register' : 'login'}`, {
        method: 'POST', body: JSON.stringify(Object.fromEntries(data.entries()))
      });
      localStorage.setItem('gather-session', JSON.stringify(result)); setSession(result); setModal(null); setNotice(`Welcome${register ? ' to Gather' : ' back'}, ${result.user.name.split(' ')[0]}.`);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not sign in'); }
    finally { setBusy(false); }
  };

  const book = async (event: EventItem) => {
    setError('');
    setBookingEventIds((current) => [...current, event.id]);
    try {
      await api(`/events/${event.id}/book`, { method: 'POST', body: JSON.stringify({ tickets: quantities[event.id] ?? 1 }) }, session!.token);
      setNotice('Your tickets are confirmed. See you there.'); await loadEvents(); if (tab === 'bookings') await loadBookings();
    } catch (error) { setError(error instanceof Error ? error.message : 'Booking failed'); }
    finally { setBookingEventIds((current) => current.filter((id) => id !== event.id)); }
  };

  const saveEvent = async (form: HTMLFormElement) => {
    setBusy(true); setError('');
    const values = new FormData(form); const payload: Record<string, unknown> = Object.fromEntries(values.entries());
    payload.seatsAvailable = Number(payload.seatsAvailable);
    payload.ticketPrice = Number(payload.ticketPrice);
    payload.dateTime = new Date(String(payload.dateTime)).toISOString();
    try {
      await api(editId ? `/events/${editId}` : '/events', { method: editId ? 'PUT' : 'POST', body: JSON.stringify(payload) }, session!.token);
      setNotice(editId ? 'Event details updated.' : 'Your event is live.'); setModal(null); await loadEvents();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not save event'); }
    finally { setBusy(false); }
  };

  const prepareEventDelete = async (event: EventItem) => {
    setBusy(true); setError('');
    try {
      const summary = await api<EventCancellationSummary>(`/events/${event.id}/cancellation-summary`, {}, session!.token);
      setManagedEvent(event); setDeleteSummary(summary); setModal('delete');
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not load booking details'); }
    finally { setBusy(false); }
  };

  const addSeats = async (form: HTMLFormElement) => {
    if (!managedEvent) return;
    setBusy(true); setError('');
    const seats = Number(new FormData(form).get('seats'));
    try {
      await api(`/events/${managedEvent.id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) }, session!.token);
      setNotice(`${seats} seats added.`); setModal(null); await loadEvents();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not add seats'); }
    finally { setBusy(false); }
  };

  const removeEvent = async () => {
    if (!managedEvent) return;
    setBusy(true); setError('');
    try {
      const result = await api<EventCancellationSummary>(`/events/${managedEvent.id}`, { method: 'DELETE' }, session!.token);
      const refundNote = result.bookingCount
        ? ` ${result.bookingCount} booking${result.bookingCount === 1 ? '' : 's'} cancelled; ${money(result.refundTotal)} in refunds must be issued outside Gather.`
        : '';
      setNotice(`${managedEvent.name} removed.${refundNote}`); setModal(null); setManagedEvent(null); setDeleteSummary(null); await loadEvents();
      if (tab === 'bookings') await loadBookings();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not delete event'); }
    finally { setBusy(false); }
  };

  const cancelBooking = async (booking: Booking) => {
    try { await api(`/bookings/${booking.id}/cancel`, { method: 'POST' }, session!.token); setNotice('Booking cancelled. Your seats are back.'); await loadBookings(); await loadEvents(); }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not cancel booking'); }
  };

  const editEvent = (event: EventItem) => {
    setEditId(event.id);
    setEventForm({ eventCode: event.eventCode, name: event.name, venue: event.venue, category: event.category, dateTime: new Date(event.dateTime).toISOString().slice(0, 16), ticketPrice: String(event.ticketPrice), seatsAvailable: event.seatsAvailable });
    setModal('edit'); setError('');
  };

  return <main className="app-shell min-h-screen">
    <header className="topbar">
      <a className="brand" href="#top" aria-label="Gather home"><span className="brand-mark"><Sparkles size={17} strokeWidth={2.2} /></span><span>gather<span className="brand-dot">.</span></span></a>
      <div className="header-center"><span className="live-dot" /> GOOD THINGS HAPPEN TOGETHER</div>
      <div className="header-actions">
        <button
          className="theme-toggle"
          type="button"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        {session && <details className="profile-menu"><summary className="profile-chip"><span className="avatar"><UserRound size={15} /></span><span>{session.user.name.split(' ')[0]}</span><ChevronDown size={14} /></summary><div className="profile-dropdown"><button onClick={() => { localStorage.removeItem('gather-session'); setSession(null); setModal('login'); }}><LogOut size={15} /> Log out</button></div></details>}
        {!session && <button className="button button-dark button-small" onClick={() => setModal('login')}>Sign in <ArrowRight size={15} /></button>}
      </div>
    </header>

    <section className="hero" id="top">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR NEXT GREAT STORY STARTS HERE</div>
        <h1>Make room<br />for <span>something</span><br /><span>real.</span></h1>
        <p className="hero-intro">The best nights aren't planned. They're discovered.<br className="desktop-break" /> Find the feeling, the people, the moment.</p>
        <a href="#discover" className="hero-link">Find your next thing <span><ArrowDownRight size={17} /></span></a>
      </div>
      <div className="hero-art" aria-label="People enjoying an outdoor concert">
        <div className="art-orb orb-one" /><div className="art-orb orb-two" />
        <div className="sunset"><div className="sun" /><div className="hill hill-back" /><div className="hill hill-front" /></div>
        <div className="crowd"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <div className="art-caption"><span className="caption-star">✳</span><span>THE FEELING IS<br />THE WHOLE POINT</span><span className="caption-rule" /></div>
        <div className="art-count"><span>{String(upcomingCount).padStart(2, '0')}</span><small>GOOD PLANS<br />WAITING</small></div>
        <span className="art-label">IN GOOD COMPANY · VOL. {new Date().getFullYear()}</span>
      </div>
      <div className="hero-footnote"><span>SCROLL TO EXPLORE</span><span className="footnote-line" /><span>01 / {heroDate.toUpperCase()}</span></div>
    </section>

    <section className="discover" id="discover">
      <div className="section-heading">
        <div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> THE GOOD STUFF</div><h2>Out there, <em>waiting.</em></h2><p>Little plans. Big memories. Pick your next one.</p></div>
        <div className="heading-aside"><span className="aside-spark">✳</span><span>HANDPICKED FOR<br />YOUR KIND OF DAY</span></div>
      </div>
      <div className="toolbar">
        <div className="tabs"><button className={tab === 'events' ? 'tab active' : 'tab'} onClick={() => setTab('events')}><Compass size={16} /> Discover</button><button className={tab === 'bookings' ? 'tab active' : 'tab'} onClick={() => setTab('bookings')}><Ticket size={16} /> My tickets</button></div>
        <div className="filter-tools"><label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name" aria-label="Search events" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}</label><div className="category-filter">{categories.map((item) => <button key={item} className={category === item ? 'filter-pill selected' : 'filter-pill'} onClick={() => setCategory(item)}>{item}</button>)}</div><details className="advanced-filter"><summary>More filters <ChevronDown size={12} /></summary><div className="advanced-panel"><label>Venue<input value={venueQuery} onChange={(event) => setVenueQuery(event.target.value)} placeholder="Any venue" /></label><label>From<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label>To<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label><label>Min $<input type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="0" /></label><label>Max $<input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Any" /></label></div></details>{isAdmin && <button className="button button-accent" onClick={() => { setEventForm({ ...blankEvent }); setEditId(''); setError(''); setModal('event'); }}>＋ Add event</button>}</div>
      </div>

      {(notice || error) && <div className={error ? 'toast toast-error' : 'toast'} role="status"><span>{error || notice}</span><button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss"><X size={15} /></button></div>}

      {tab === 'events' ? <>
        <div className="results-line"><span>{events.length ? `SHOWING ${String(events.length).padStart(2, '0')} EVENTS` : 'NO EVENTS FOUND'}</span><span>SORTED BY DATE <ArrowDownRight size={14} /></span></div>
        <div className="event-grid">
          {events.map((event, index) => <article className="event-card" key={event.id}>
            <div className={`event-visual visual-${index % 4}`}>
              <span className="event-category">{event.category}</span><span className="visual-shape shape-a" /><span className="visual-shape shape-b" /><span className="visual-shape shape-c" />
              <span className="visual-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="visual-monogram">{event.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>
            </div>
            <div className="event-details"><div className="event-date"><CalendarDays size={14} /> {dateLabel(event.dateTime)} <span>·</span> {timeLabel(event.dateTime)}</div><h3>{event.name}</h3><div className="venue"><MapPin size={14} /> {event.venue}</div>
              <div className="event-card-foot"><div><strong>{money(event.ticketPrice)}</strong><small>{event.seatsAvailable ? `${event.seatsAvailable} spots left` : 'Sold out'}</small></div><div className="buy-tools">{event.seatsAvailable > 0 && <select aria-label={`Ticket count for ${event.name}`} value={quantities[event.id] ?? 1} onChange={(e) => setQuantities({ ...quantities, [event.id]: Number(e.target.value) })}>{Array.from({ length: Math.min(8, event.seatsAvailable) }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} {i === 0 ? 'ticket' : 'tickets'}</option>)}</select>}<button className="book-button" disabled={!event.seatsAvailable || new Date(event.dateTime) <= new Date() || bookingEventIds.includes(event.id)} onClick={() => void book(event)} aria-label={`Book ${event.name}`}><ArrowRight size={18} /></button></div></div>
              {isAdmin && <div className="admin-actions"><button onClick={() => editEvent(event)}>Edit</button><button onClick={() => { setManagedEvent(event); setSeatCount(''); setError(''); setModal('seats'); }}>Add seats</button><button disabled={busy} onClick={() => void prepareEventDelete(event)}>Delete</button></div>}
            </div>
          </article>)}
          {!events.length && <div className="empty-state"><span className="empty-icon"><Search size={22} /></span><h3>Nothing on the calendar yet.</h3><p>Try a different search or category. Your next plan is out there.</p></div>}
        </div>
      </> : <div className="booking-list">
        {bookings.map((booking) => {
          const eventName = booking.event?.name ?? booking.eventName ?? 'Event removed';
          const eventVenue = booking.event?.venue ?? booking.eventVenue;
          const eventDateTime = booking.event?.dateTime ?? booking.eventDateTime;
          return <article className="booking-row" key={booking.id}><div className="booking-date">{eventDateTime ? <><span>{new Date(eventDateTime).toLocaleDateString('en', { month: 'short' }).toUpperCase()}</span><strong>{new Date(eventDateTime).getDate()}</strong></> : <Ticket size={18} />}</div><div className="booking-main">{eventDateTime && <span className="event-date">{dateLabel(eventDateTime)} · {timeLabel(eventDateTime)}</span>}<h3>{eventName}</h3><div className="venue">{eventVenue && <><MapPin size={14} /> {eventVenue} <span>·</span></>}{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</div></div><div className="booking-total"><strong>{money(booking.totalPrice)}</strong><span className={booking.status === 'CONFIRMED' ? 'status confirmed' : 'status cancelled'}><i /> {booking.status.toLowerCase()}</span></div>{booking.status === 'CONFIRMED' && booking.event && new Date(booking.event.dateTime) > new Date() && <button className="cancel-button" onClick={() => void cancelBooking(booking)}>Cancel booking</button>}</article>;
        })}
        {!bookings.length && <div className="empty-state"><span className="empty-icon"><Ticket size={22} /></span><h3>Your next story is unwritten.</h3><p>Find an event that feels like you and book a spot.</p><button className="button button-dark" onClick={() => setTab('events')}>Explore events <ArrowRight size={15} /></button></div>}
      </div>}
    </section>

    <footer className="footer"><div className="footer-brand"><span className="brand-mark"><Sparkles size={16} /></span><span>gather<span className="brand-dot">.</span></span></div><span>MAKE A DAY OF IT.</span><span>© {new Date().getFullYear()} GATHER EVENTS</span></footer>

    {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal" role="dialog" aria-modal="true" aria-label={modal === 'login' ? 'Sign in' : 'Manage event'}><button className="modal-close" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button>
      {modal === 'login' ? <><div className="modal-kicker"><span className="eyebrow-line" /> {register ? 'COME ON IN' : 'GOOD TO SEE YOU'}</div><h2>{register ? 'Join the good.' : 'Welcome back.'}</h2><p className="modal-intro">{register ? 'Make your next great memory happen.' : 'Your next great night is just around the corner.'}</p><form onSubmit={(event) => { event.preventDefault(); void signIn(event.currentTarget); }} className="modal-form">{register && <label>Your name<input name="name" required autoComplete="name" placeholder="Alex Morgan" /></label>}<label>Email address<input name="email" required type="email" autoComplete="email" placeholder="you@example.com" /></label><label>Password<input name="password" required minLength={register ? 8 : 1} type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 8 characters' : 'Your password'} /></label>{error && <p className="form-error">{error}</p>}<button className="button button-dark full-button" disabled={busy}>{busy ? 'One moment…' : register ? 'Create your account' : 'Sign in'} <ArrowRight size={16} /></button></form><p className="switch-auth">{register ? 'Already have an account?' : 'New around here?'} <button onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Sign in' : 'Create an account'}</button></p></> : modal === 'delete' ? <><div className="admin-modal-icon warning-icon"><AlertTriangle size={21} /></div><div className="modal-kicker"><span className="eyebrow-line" /> EVENT CANCELLATION</div><h2>Cancel this event?</h2><p className="modal-intro"><strong>{deleteSummary?.eventName ?? managedEvent?.name}</strong> will be removed. All confirmed bookings will be cancelled and ticket holders' booking history will be kept.</p><div className="cancellation-summary"><div><span>Bookings to cancel</span><strong>{deleteSummary?.bookingCount ?? '—'}</strong></div><div><span>Refund amount to process</span><strong>{money(deleteSummary?.refundTotal ?? 0)}</strong></div></div><p className="refund-disclaimer">Gather does not process payments. Refunds must be issued to ticket holders separately.</p>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><button className="button button-quiet" onClick={() => setModal(null)} disabled={busy}>Keep event</button><button className="button button-danger" onClick={() => void removeEvent()} disabled={busy}>{busy ? 'Cancelling…' : <>Cancel event <Trash2 size={15} /></>}</button></div></> : modal === 'seats' ? <><div className="admin-modal-icon seats-icon"><Plus size={21} /></div><div className="modal-kicker"><span className="eyebrow-line" /> ADMIN STUDIO</div><h2>Add more seats.</h2><p className="modal-intro">Increase the available capacity for <strong>{managedEvent?.name}</strong>.</p><form onSubmit={(event) => { event.preventDefault(); void addSeats(event.currentTarget); }} className="modal-form seats-form"><label>Number of seats<input name="seats" type="number" min="1" step="1" required value={seatCount} onChange={(event) => setSeatCount(event.target.value)} placeholder="e.g. 25" /></label>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button className="button button-dark" disabled={busy || !seatCount}>{busy ? 'Adding…' : <>Add seats <Plus size={15} /></>}</button></div></form></> : <><div className="modal-kicker"><span className="eyebrow-line" /> ADMIN STUDIO</div><h2>{modal === 'edit' ? 'Shape the details.' : 'Put it out there.'}</h2><p className="modal-intro">{modal === 'edit' ? 'Keep the good plans up to date.' : 'Give people something to look forward to.'}</p><form onSubmit={(event) => { event.preventDefault(); void saveEvent(event.currentTarget); }} className="modal-form event-form"><label>Event name<input name="name" required defaultValue={eventForm.name} placeholder="The name everyone will remember" /></label><div className="form-row"><label>Event code<input name="eventCode" required defaultValue={eventForm.eventCode} placeholder="EVT-2026-01" /></label><label>Category<select name="category" defaultValue={eventForm.category}><option>concert</option><option>conference</option><option>sports</option><option>theatre</option><option>festival</option><option>comedy</option></select></label></div><div className="form-row"><label>Venue<input name="venue" required defaultValue={eventForm.venue} placeholder="Where it happens" /></label><label>Date and time<input name="dateTime" type="datetime-local" required defaultValue={eventForm.dateTime} /></label></div><div className="form-row"><label>Ticket price ($)<input name="ticketPrice" type="number" min="0.01" step="0.01" required defaultValue={eventForm.ticketPrice} /></label><label>Available seats<input name="seatsAvailable" type="number" min="0" step="1" required defaultValue={eventForm.seatsAvailable} /></label></div>{error && <p className="form-error">{error}</p>}<button className="button button-dark full-button" disabled={busy}>{busy ? 'Saving…' : 'Save event'} <Check size={16} /></button></form></>}
    </section></div>}
  </main>;
}
