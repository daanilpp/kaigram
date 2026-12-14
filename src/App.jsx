import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home, Compass, PlusSquare, MessageCircle, Bell, Search, Settings, Heart,
  Bookmark, Share2, Trash2, X, ChevronLeft, ChevronRight, MapPin, CalendarDays,
  Clock, Users, Star, ImagePlus, Send, Lock, Globe, Moon, Sun, MonitorSmartphone,
  LogOut, Check, Dumbbell, BookOpen, Clapperboard, Gamepad2, Tv, Sparkles, Download,
} from 'lucide-react';
import { api, isDemo, VAPID_PUBLIC_KEY } from './store.js';

/* ---------------- utilidades ---------------- */
const initials = (u) => (u?.full_name || u?.username || '?').trim().slice(0, 1).toUpperCase();
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `hace ${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString('es-ES');
}
const fmtDateTime = (iso) => iso
  ? new Date(iso).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  : '';
const TYPE_LABEL = { photo: 'Foto', text: 'Texto', activity: 'Actividad', review: 'Reseña', event: 'Evento' };
const REVIEW_ICON = { Libro: BookOpen, 'Película': Clapperboard, Serie: Tv, Juego: Gamepad2 };

function Logo({ size = 34, withWord = true }) {
  return (
    <span className="brand">
      <img src="/logo.svg" alt="" width={size} height={size} />
      {withWord && <span className="brand-word">Qrew</span>}
    </span>
  );
}
function Avatar({ user, size = 40, ring = false }) {
  const inner = user?.avatar_url
    ? <img className="avatar" style={{ width: size, height: size }} src={user.avatar_url} alt={user.username || ''} />
    : <span className="avatar avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.42 }}>{initials(user)}</span>;
  return ring ? <span className="avatar-ring">{inner}</span> : inner;
}
function RichText({ text, onProfile, onTag }) {
  if (!text) return null;
  const parts = String(text).split(/(\s+)/);
  return (
    <>
      {parts.map((part, i) => {
        if (/^@[\w.]+$/.test(part)) {
          return <button key={i} className="mention" onClick={() => onProfile?.(part.slice(1))}>{part}</button>;
        }
        if (/^#[\wáéíóúñ]+$/i.test(part)) {
          return <button key={i} className="mention" onClick={() => onTag?.(part.slice(1))}>{part}</button>;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
function Stars({ value, onChange }) {
  return (
    <span className="stars" role={onChange ? 'radiogroup' : undefined} aria-label={`${value} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange}
          className={n <= Math.round(value) ? 'star on' : 'star'}
          onClick={() => onChange?.(n)} aria-label={`${n} estrellas`}>
          <Star size={onChange ? 26 : 16} fill={n <= Math.round(value) ? 'currentColor' : 'none'} />
        </button>
      ))}
    </span>
  );
}

/* ---------------- tema ---------------- */
function useTheme() {
  const [pref, setPref] = useState(() => localStorage.getItem('qrew-theme') || 'auto');
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = pref === 'dark' || (pref === 'auto' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#14161a' : '#ffffff');
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [pref]);
  const change = (p) => { localStorage.setItem('qrew-theme', p); setPref(p); };
  return [pref, change];
}

/* ---------------- app ---------------- */
function parseHash() {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  if (name === 'u' && arg) return { name: 'profile', username: decodeURIComponent(arg) };
  if (['explore', 'messages', 'notifications', 'settings'].includes(name)) return { name };
  return { name: 'feed' };
}

export default function App() {
  const [me, setMe] = useState(undefined);
  const [data, setData] = useState(null);
  const [view, setView] = useState(parseHash);
  const [showCreate, setShowCreate] = useState(false);
  const [storyUser, setStoryUser] = useState(null);
  const [error, setError] = useState('');
  const [themePref, setThemePref] = useTheme();
  const refreshTimer = useRef(null);

  const navigate = useCallback((v) => {
    setView(v);
    const hash = v.name === 'profile' ? `#/u/${encodeURIComponent(v.username)}`
      : v.name === 'feed' ? '#/' : `#/${v.name}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setView(parseHash());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refresh = useCallback(async (userId) => {
    const id = userId || me?.id;
    if (!id) return;
    try { setData(await api.loadAll(id)); } catch (e) { setError(e.message || 'Error al cargar'); }
  }, [me?.id]);

  useEffect(() => {
    let alive = true;
    api.currentUser().then(async (user) => {
      if (!alive) return;
      setMe(user);
      if (user) setData(await api.loadAll(user.id));
    }).catch((e) => { if (alive) { setMe(null); setError(e.message); } });
    const off = api.onAuthChange(() => {
      api.currentUser().then(async (user) => {
        if (!alive) return;
        setMe(user);
        if (user) setData(await api.loadAll(user.id));
      }).catch(() => {});
    });
    return () => { alive = false; off(); };
  }, []);

  useEffect(() => {
    if (!me) return undefined;
    return api.subscribeRealtime(() => {
      clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => refresh(), 600);
    });
  }, [me, refresh]);

  const ctx = useMemo(() => {
    if (!me || !data) return null;
    const followStatus = (targetId) =>
      data.follows.find((f) => f.follower_id === me.id && f.following_id === targetId)?.status || null;
    const followersOf = (id) => data.follows.filter((f) => f.following_id === id && f.status === 'accepted').length;
    const followingOf = (id) => data.follows.filter((f) => f.follower_id === id && f.status === 'accepted').length;
    const canSee = (user) => !user?.is_private || user.id === me.id || followStatus(user.id) === 'accepted';
    return { followStatus, followersOf, followingOf, canSee };
  }, [me, data]);

  if (me === undefined) {
    return <div className="center-screen"><Logo size={72} withWord={false} /><p className="muted">Cargando Qrew…</p></div>;
  }
  if (!me) return <AuthScreen onAuth={async (user) => { setMe(user); setData(await api.loadAll(user.id)); }} />;
  if (!data || !ctx) {
    return <div className="center-screen"><Logo size={72} withWord={false} /><p className="muted">Preparando tu Qrew…</p></div>;
  }

  const unread = data.notifications.filter((n) => !n.is_read).length;
  const goProfile = (username) => username && navigate({ name: 'profile', username });
  const shared = { me, data, ctx, refresh: () => refresh(), goProfile, navigate, setStoryUser };

  const navItems = [
    { name: 'feed', label: 'Inicio', Icon: Home },
    { name: 'explore', label: 'Explorar', Icon: Compass },
    { name: 'create', label: 'Crear', Icon: PlusSquare },
    { name: 'messages', label: 'Mensajes', Icon: MessageCircle },
    { name: 'notifications', label: 'Notificaciones', Icon: Bell, badge: unread },
  ];

  return (
    <div className="layout">
      <aside className="sidebar">
        <button className="brand-btn" onClick={() => navigate({ name: 'feed' })} aria-label="Qrew, inicio">
          <Logo size={38} />
        </button>
        <nav className="side-nav">
          {navItems.map(({ name, label, Icon, badge }) => (
            <button key={name}
              className={view.name === name ? 'nav-item active' : 'nav-item'}
              onClick={() => (name === 'create' ? setShowCreate(true) : navigate({ name }))}>
              <span className="nav-icon"><Icon size={24} />{badge > 0 && <span className="badge">{badge}</span>}</span>
              <span>{label}</span>
            </button>
          ))}
          <button className={view.name === 'profile' ? 'nav-item active' : 'nav-item'} onClick={() => goProfile(me.username)}>
            <Avatar user={me} size={26} /><span>Perfil</span>
          </button>
          <button className={view.name === 'settings' ? 'nav-item active' : 'nav-item'} onClick={() => navigate({ name: 'settings' })}>
            <span className="nav-icon"><Settings size={24} /></span><span>Ajustes</span>
          </button>
        </nav>
        <div className="sidebar-foot">
          {isDemo && <p className="demo-badge">Modo demo local</p>}
          <p className="muted small">qrew · tu gente, tus planes</p>
        </div>
      </aside>

      <header className="topbar">
        <button className="brand-btn" onClick={() => navigate({ name: 'feed' })} aria-label="Qrew, inicio"><Logo size={32} /></button>
        <div className="topbar-actions">
          <button className="icon-btn" onClick={() => navigate({ name: 'explore' })} aria-label="Buscar"><Search size={23} /></button>
          <button className="icon-btn badge-wrap" onClick={() => navigate({ name: 'notifications' })} aria-label="Notificaciones">
            <Bell size={23} />{unread > 0 && <span className="badge">{unread}</span>}
          </button>
          <button className="icon-btn" onClick={() => navigate({ name: 'messages' })} aria-label="Mensajes"><MessageCircle size={23} /></button>
        </div>
      </header>

      <main className="main">
        {error && <p className="error-box">{error}</p>}
        {view.name === 'feed' && <Feed {...shared} onCreate={() => setShowCreate(true)} />}
        {view.name === 'explore' && <Explore {...shared} />}
        {view.name === 'notifications' && <Notifications {...shared} />}
        {view.name === 'messages' && <Messages {...shared} />}
        {view.name === 'settings' && (
          <SettingsPage me={me} themePref={themePref} setThemePref={setThemePref}
            refresh={() => refresh()} onMeUpdated={setMe}
            onSignOut={async () => { await api.signOut(); setMe(null); setData(null); }} />
        )}
        {view.name === 'profile' && (
          <Profile {...shared} username={view.username}
            onMeUpdated={setMe}
            onSignOut={async () => { await api.signOut(); setMe(null); setData(null); }} />
        )}
      </main>

      <nav className="bottombar">
        {navItems.map(({ name, label, Icon, badge }) => (
          <button key={name} aria-label={label}
            className={view.name === name ? 'bottom-item active' : 'bottom-item'}
            onClick={() => (name === 'create' ? setShowCreate(true) : navigate({ name }))}>
            <span className="nav-icon"><Icon size={25} />{badge > 0 && <span className="badge">{badge}</span>}</span>
          </button>
        ))}
        <button aria-label="Perfil" className={view.name === 'profile' ? 'bottom-item active' : 'bottom-item'}
          onClick={() => goProfile(me.username)}>
          <Avatar user={me} size={27} />
        </button>
      </nav>

      {showCreate && (
        <CreatePost me={me} onClose={() => setShowCreate(false)}
          onCreated={async () => { setShowCreate(false); navigate({ name: 'feed' }); await refresh(); }} />
      )}
      {storyUser && (
        <StoryViewer me={me} data={data} startUserId={storyUser}
          onClose={() => setStoryUser(null)} refresh={() => refresh()} goProfile={goProfile} />
      )}
    </div>
  );
}

/* ---------------- autenticación ---------------- */
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', username: '', full_name: '' });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setInfo('');
    try {
      if (mode === 'login') {
        onAuth(await api.signIn(form));
      } else if (mode === 'reset') {
        await api.resetPassword(form.email);
        setInfo('Si ese correo tiene cuenta, te llegará un enlace para restablecer la contraseña.');
      } else {
        const res = await api.signUp({
          ...form,
          username: form.username.trim().toLowerCase().replace(/\s+/g, '_'),
        });
        if (res.needsConfirmation) {
          setInfo('Cuenta creada 🍑 Revisa tu correo y pulsa el enlace de confirmación para entrar en Qrew.');
          setMode('login');
        } else onAuth(res.user);
      }
    } catch (err) {
      setError(err.message || 'Algo ha fallado.');
    } finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <Logo size={64} />
        <p className="auth-sub">Tu gente, tus planes, tus momentos.</p>
        {mode === 'register' && (
          <>
            <input placeholder="Nombre completo" value={form.full_name} onChange={set('full_name')} required autoComplete="name" />
            <input placeholder="Nombre de usuario" value={form.username} onChange={set('username')} required
              pattern="[A-Za-z0-9_.]+" title="Letras, números, guion bajo y punto" autoComplete="username" />
          </>
        )}
        <input type={mode === 'login' ? 'text' : 'email'} inputMode="email"
          placeholder={mode === 'login' ? 'Correo electrónico o usuario' : 'Correo electrónico'}
          value={form.email} onChange={set('email')} required autoComplete="email" />
        {mode !== 'reset' && (
          <input type="password" placeholder="Contraseña" value={form.password} onChange={set('password')}
            required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        )}
        {error && <p className="error-box">{error}</p>}
        {info && <p className="info-box">{info}</p>}
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Un momento…' : mode === 'login' ? 'Iniciar sesión' : mode === 'reset' ? 'Enviar enlace' : 'Crear mi cuenta'}
        </button>
        {mode === 'login' && !isDemo && (
          <div className="auth-links">
            <button type="button" className="link-btn muted" onClick={() => { setMode('reset'); setError(''); setInfo(''); }}>
              ¿Olvidaste tu contraseña?
            </button>
            {form.email && (
              <button type="button" className="link-btn muted" onClick={async () => {
                try { await api.resendConfirmation(form.email); setInfo('Correo de confirmación reenviado.'); }
                catch (err) { setError(err.message); }
              }}>
                Reenviar confirmación
              </button>
            )}
          </div>
        )}
        {isDemo && mode === 'login' && (
          <p className="demo-hint">Modo demo: entra con <b>daniel@demo.local</b> / <b>demo1234</b> o crea tu cuenta.</p>
        )}
        <p className="auth-switch">
          {mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}{' '}
          <button type="button" className="link-btn"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setInfo(''); }}>
            {mode === 'login' ? 'Regístrate' : 'Inicia sesión'}
          </button>
        </p>
      </form>
    </div>
  );
}

/* ---------------- historias ---------------- */
function StoriesBar({ me, data, ctx, refresh, setStoryUser }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const byUser = useMemo(() => {
    const map = new Map();
    data.stories.forEach((s) => {
      if (!ctx.canSee(s.author)) return;
      if (!map.has(s.user_id)) map.set(s.user_id, []);
      map.get(s.user_id).push(s);
    });
    return [...map.entries()]
      .map(([userId, stories]) => ({ user: data.usersById[userId], stories }))
      .filter((x) => x.user)
      .sort((a, b) => (a.user.id === me.id ? -1 : b.user.id === me.id ? 1 : 0));
  }, [data, ctx, me.id]);

  const addStory = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const url = await api.uploadImage(me.id, file);
      await api.createStory(me.id, { image_url: url, caption: '' });
      await refresh();
      setStoryUser(me.id);
    } catch (err) { alert(err.message || 'No se ha podido subir la historia.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="stories-bar">
      <button className="story-item" onClick={() => fileRef.current.click()} disabled={busy}>
        <span className="story-add"><Avatar user={me} size={58} /><span className="story-plus">+</span></span>
        <small>{busy ? 'Subiendo…' : 'Tu historia'}</small>
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={addStory} />
      {byUser.filter((x) => x.user.id !== me.id).map(({ user }) => (
        <button key={user.id} className="story-item" onClick={() => setStoryUser(user.id)}>
          <Avatar user={user} size={58} ring />
          <small>{user.username}</small>
        </button>
      ))}
      {byUser.some((x) => x.user.id === me.id) && (
        <button className="story-item" onClick={() => setStoryUser(me.id)}>
          <Avatar user={me} size={58} ring />
          <small>Ver la tuya</small>
        </button>
      )}
    </div>
  );
}

function StoryViewer({ me, data, startUserId, onClose, refresh, goProfile }) {
  const groups = useMemo(() => {
    const map = new Map();
    data.stories.forEach((s) => {
      if (!map.has(s.user_id)) map.set(s.user_id, []);
      map.get(s.user_id).push(s);
    });
    return [...map.entries()].map(([userId, stories]) => ({ user: data.usersById[userId], stories }))
      .filter((x) => x.user);
  }, [data]);
  const startIdx = Math.max(0, groups.findIndex((g) => g.user.id === startUserId));
  const [gi, setGi] = useState(startIdx);
  const [si, setSi] = useState(0);
  const group = groups[gi];
  const story = group?.stories[si];

  useEffect(() => {
    if (!story) return undefined;
    const t = setTimeout(() => next(), 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gi, si]);

  if (!group || !story) return null;
  const next = () => {
    if (si + 1 < group.stories.length) setSi(si + 1);
    else if (gi + 1 < groups.length) { setGi(gi + 1); setSi(0); }
    else onClose();
  };
  const prev = () => {
    if (si > 0) setSi(si - 1);
    else if (gi > 0) { setGi(gi - 1); setSi(groups[gi - 1].stories.length - 1); }
  };

  return (
    <div className="story-viewer" role="dialog" aria-label="Historias">
      <div className="story-frame">
        <img src={story.image_url} alt={story.caption || 'Historia'} />
        <div className="story-progress">
          {group.stories.map((s, i) => (
            <span key={s.id} className={i < si ? 'done' : i === si ? 'current' : ''} />
          ))}
        </div>
        <header className="story-head">
          <button className="user-row-main light" onClick={() => { onClose(); goProfile(group.user.username); }}>
            <Avatar user={group.user} size={34} />
            <span className="user-meta"><b>{group.user.username}</b><small>{timeAgo(story.created_at)}</small></span>
          </button>
          <div className="story-head-actions">
            {story.user_id === me.id && (
              <>
                <button className="icon-btn light" title="Guardar en destacadas"
                  onClick={async () => {
                    const title = prompt('Nombre de la destacada:', 'Destacadas');
                    if (!title) return;
                    await api.createHighlight(me.id, { title, cover_url: story.image_url, story_id: story.id });
                    await refresh();
                    alert('Guardada en destacadas ✨');
                  }}>
                  <Sparkles size={20} />
                </button>
                <button className="icon-btn light" title="Eliminar historia"
                  onClick={async () => { if (confirm('¿Eliminar esta historia?')) { await api.deleteStory(story.id); await refresh(); onClose(); } }}>
                  <Trash2 size={20} />
                </button>
              </>
            )}
            <button className="icon-btn light" onClick={onClose} aria-label="Cerrar"><X size={24} /></button>
          </div>
        </header>
        {story.caption && <p className="story-caption">{story.caption}</p>}
        {story.user_id !== me.id && (
          <div className="story-reactions">
            {['❤️', '🔥', '😂', '😮', '🍑'].map((emoji) => (
              <button key={emoji} aria-label={`Reaccionar ${emoji}`}
                className={(story.reactions || []).some((r) => r.user_id === me.id && r.reaction === emoji) ? 'mine' : ''}
                onClick={async () => { await api.reactStory(me.id, story.id, emoji); await refresh(); }}>
                {emoji}
              </button>
            ))}
          </div>
        )}
        {story.user_id === me.id && (story.reactions || []).length > 0 && (
          <p className="story-caption">{(story.reactions || []).map((r) => r.reaction).join(' ')}</p>
        )}
        <button className="story-nav left" onClick={prev} aria-label="Anterior"><ChevronLeft size={28} /></button>
        <button className="story-nav right" onClick={next} aria-label="Siguiente"><ChevronRight size={28} /></button>
      </div>
    </div>
  );
}

/* ---------------- feed ---------------- */
const FILTERS = [
  { id: 'all', label: 'Todo' }, { id: 'photo', label: 'Fotos' }, { id: 'text', label: 'Texto' },
  { id: 'activity', label: 'Actividades' }, { id: 'review', label: 'Reseñas' }, { id: 'event', label: 'Eventos' },
];

function Feed({ me, data, ctx, refresh, goProfile, navigate, setStoryUser, onCreate }) {
  const [filter, setFilter] = useState('all');
  const [onlyFollowing, setOnlyFollowing] = useState(false);
  const visible = data.posts.filter((p) => {
    if (!ctx.canSee(p.author)) return false;
    if (filter !== 'all' && p.post_type !== filter) return false;
    if (onlyFollowing && p.user_id !== me.id && ctx.followStatus(p.user_id) !== 'accepted') return false;
    return true;
  });
  const suggestions = data.users.filter((u) => u.id !== me.id && !ctx.followStatus(u.id)).slice(0, 5);
  const upcoming = data.posts.filter((p) => p.post_type === 'event'
    && p.metadata?.starts_at && new Date(p.metadata.starts_at) > new Date()
    && ctx.canSee(p.author)).slice(0, 4);

  return (
    <div className="feed-wrap">
      <section className="feed">
        <StoriesBar me={me} data={data} ctx={ctx} refresh={refresh} setStoryUser={setStoryUser} />
        <div className="filter-row">
          {FILTERS.map((f) => (
            <button key={f.id} className={filter === f.id ? 'chip active' : 'chip'} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
          <button className={onlyFollowing ? 'chip active' : 'chip'} onClick={() => setOnlyFollowing(!onlyFollowing)}>
            Solo seguidos
          </button>
        </div>
        {visible.length === 0 && (
          <div className="empty-card">
            <Logo size={48} withWord={false} />
            <p>Todavía no hay nada por aquí.</p>
            <button className="btn-primary small" onClick={onCreate}>Crear la primera publicación</button>
          </div>
        )}
        {visible.map((p) => (
          <PostCard key={p.id} me={me} post={p} refresh={refresh} goProfile={goProfile} navigate={navigate} />
        ))}
      </section>
      <aside className="right-col">
        <button className="user-row" onClick={() => goProfile(me.username)}>
          <Avatar user={me} size={44} />
          <span className="user-meta"><b>{me.username}</b><small>{me.full_name}</small></span>
        </button>
        {upcoming.length > 0 && (
          <>
            <h3 className="side-title">Planes próximos</h3>
            {upcoming.map((p) => (
              <button key={p.id} className="event-mini" onClick={() => goProfile(p.author?.username)}>
                <CalendarDays size={18} />
                <span><b>{p.title || 'Evento'}</b><small>{fmtDateTime(p.metadata.starts_at)}{p.location ? ` · ${p.location}` : ''}</small></span>
              </button>
            ))}
          </>
        )}
        {suggestions.length > 0 && <h3 className="side-title">Sugerencias para ti</h3>}
        {suggestions.map((u) => (
          <FollowRow key={u.id} me={me} user={u} ctx={ctx} refresh={refresh} goProfile={goProfile} />
        ))}
        {isDemo && <p className="demo-badge">Modo demo: datos en este navegador</p>}
      </aside>
    </div>
  );
}

function FollowRow({ me, user, ctx, refresh, goProfile }) {
  const status = ctx.followStatus(user.id);
  const [busy, setBusy] = useState(false);
  return (
    <div className="user-row">
      <button className="user-row-main" onClick={() => goProfile(user.username)}>
        <Avatar user={user} size={42} />
        <span className="user-meta">
          <b>{user.username}{user.is_private && <Lock size={12} className="inline-icon" />}</b>
          <small>{user.full_name}</small>
        </span>
      </button>
      {user.id !== me.id && (
        <button disabled={busy}
          className={status ? 'btn-secondary small' : 'btn-primary small'}
          onClick={async () => { setBusy(true); try { await api.toggleFollow(me, user, status); await refresh(); } finally { setBusy(false); } }}>
          {status === 'accepted' ? 'Siguiendo' : status === 'pending' ? 'Solicitado' : 'Seguir'}
        </button>
      )}
    </div>
  );
}

/* ---------------- publicación ---------------- */
function PostCard({ me, post, refresh, goProfile, navigate }) {
  const [comment, setComment] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const liked = post.likes.some((l) => l.user_id === me.id);
  const joined = post.attendees.some((u) => u.id === me.id);
  const meta = post.metadata || {};
  const ReviewIcon = REVIEW_ICON[meta.kind] || Star;

  const act = async (fn) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); await refresh(); }
    catch (e) { alert(e.message || 'Algo ha fallado.'); }
    finally { setBusy(false); }
  };
  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/u/${post.author?.username}`;
    const text = post.title || post.caption || post.body?.slice(0, 80) || 'Mira esto en Qrew';
    try {
      if (navigator.share) await navigator.share({ title: 'Qrew', text, url });
      else { await navigator.clipboard.writeText(url); alert('Enlace copiado 🔗'); }
    } catch { /* cancelado */ }
  };

  return (
    <article className={`post post-${post.post_type}`}>
      <header className="post-head">
        <button className="user-row-main" onClick={() => goProfile(post.author?.username)}>
          <Avatar user={post.author} size={40} />
          <span className="user-meta">
            <b>{post.author?.username}</b>
            <small>{timeAgo(post.created_at)}{post.location ? ` · ${post.location}` : ''}</small>
          </span>
        </button>
        <span className="type-badge">{TYPE_LABEL[post.post_type] || 'Foto'}</span>
        {post.user_id === me.id && (confirmDelete ? (
          <span className="confirm-delete">
            <button className="btn-danger small" disabled={busy}
              onClick={() => act(() => api.deletePost(post.id))}>Eliminar</button>
            <button className="btn-secondary small" onClick={() => setConfirmDelete(false)}>No</button>
          </span>
        ) : (
          <button className="icon-btn" title="Eliminar publicación" aria-label="Eliminar publicación"
            onClick={() => setConfirmDelete(true)}>
            <Trash2 size={18} />
          </button>
        ))}
      </header>

      {post.post_type === 'event' && (
        <div className="event-head">
          <h3>{post.title}</h3>
          <p className="event-meta">
            <span><CalendarDays size={15} /> {fmtDateTime(meta.starts_at)}</span>
            {post.location && <span><MapPin size={15} /> {post.location}</span>}
            <span><Users size={15} /> {post.attendees.length}{meta.capacity ? `/${meta.capacity}` : ''} apuntados</span>
          </p>
        </div>
      )}
      {post.post_type === 'review' && (
        <div className="review-head">
          <span className="review-kind"><ReviewIcon size={18} /> {meta.kind || 'Reseña'}</span>
          <h3>{meta.subject}</h3>
          <Stars value={meta.rating || 0} />
        </div>
      )}
      {post.post_type === 'activity' && (
        <div className="activity-head">
          <span className="activity-icon"><Dumbbell size={20} /></span>
          <div>
            <h3>{meta.activity || 'Actividad'}</h3>
            <p className="event-meta">
              {meta.duration_min ? <span><Clock size={15} /> {meta.duration_min} min</span> : null}
              {meta.distance_km ? <span>{meta.distance_km} km</span> : null}
              {meta.intensity ? <span>Intensidad {String(meta.intensity).toLowerCase()}</span> : null}
            </p>
          </div>
        </div>
      )}

      {(meta.media?.length > 1) ? (
        <Carousel images={meta.media} alt={post.caption || post.title || 'Publicación'}
          onDoubleClick={() => { if (!liked) act(() => api.toggleLike(me.id, post.id, false)); }} />
      ) : post.image_url && (
        <img className="post-img" src={post.image_url} alt={post.caption || post.title || 'Publicación'}
          loading="lazy" onDoubleClick={() => { if (!liked) act(() => api.toggleLike(me.id, post.id, false)); }} />
      )}

      <div className="post-actions">
        <button className={liked ? 'action-btn liked' : 'action-btn'} disabled={busy}
          onClick={() => act(() => api.toggleLike(me.id, post.id, liked))} aria-label="Me gusta">
          <Heart size={24} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <button className="action-btn" onClick={() => setShowComments(!showComments)} aria-label="Comentarios">
          <MessageCircle size={24} />
        </button>
        <button className="action-btn" onClick={share} aria-label="Compartir"><Share2 size={22} /></button>
        <span className="spacer" />
        <button className={post.saved ? 'action-btn saved' : 'action-btn'} disabled={busy}
          onClick={() => act(() => api.toggleSave(me.id, post.id, post.saved))} aria-label="Guardar">
          <Bookmark size={23} fill={post.saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="post-body">
        <p className="likes-count">{post.likes.length} {post.likes.length === 1 ? 'me gusta' : 'me gusta'}</p>
        {post.caption && (
          <p><button className="link-btn bold" onClick={() => goProfile(post.author?.username)}>{post.author?.username}</button>{' '}
            <RichText text={post.caption} onProfile={goProfile} /></p>
        )}
        {post.body && <p className={post.post_type === 'text' ? 'text-post' : 'post-text'}>
          <RichText text={post.body} onProfile={goProfile} /></p>}

        {meta.poll?.options?.length > 1 && (
          <Poll me={me} post={post} act={act} />
        )}
        {post.post_type === 'event' && (
          <div className="event-join">
            <div className="attendee-avatars">
              {post.attendees.slice(0, 6).map((u) => <Avatar key={u.id} user={u} size={28} />)}
              {post.attendees.length > 0 && (
                <small>{post.attendees.slice(0, 3).map((u) => u.username).join(', ')}
                  {post.attendees.length > 3 ? ` y ${post.attendees.length - 3} más` : ''}</small>
              )}
            </div>
            <button disabled={busy || (!joined && meta.capacity && post.attendees.length >= meta.capacity)}
              className={joined ? 'btn-secondary small' : 'btn-primary small'}
              onClick={() => act(() => api.toggleEventAttendee(me.id, post.id, joined))}>
              {joined ? 'Apuntado ✓' : meta.capacity && post.attendees.length >= meta.capacity ? 'Completo' : 'Me apunto'}
            </button>
          </div>
        )}

        {post.comments.length > 0 && !showComments && (
          <button className="link-btn muted" onClick={() => setShowComments(true)}>
            Ver los {post.comments.length} comentarios
          </button>
        )}
        {showComments && post.comments.map((c) => (
          <p key={c.id} className="comment-line">
            <button className="link-btn bold" onClick={() => goProfile(c.author?.username)}>{c.author?.username}</button>{' '}
            <RichText text={c.text} onProfile={goProfile} /> <small className="muted">{timeAgo(c.created_at)}</small>
          </p>
        ))}
        <form className="comment-form" onSubmit={(e) => {
          e.preventDefault();
          if (!comment.trim()) return;
          const text = comment.trim();
          setComment(''); setShowComments(true);
          act(() => api.addComment(me.id, post.id, text));
        }}>
          <Avatar user={me} size={28} />
          <input placeholder="Añade un comentario…" value={comment} onChange={(e) => setComment(e.target.value)} />
          {comment.trim() && <button className="link-btn" type="submit">Publicar</button>}
        </form>
      </div>
    </article>
  );
}

function Carousel({ images, alt, onDoubleClick }) {
  const [i, setI] = useState(0);
  return (
    <div className="carousel">
      <img className="post-img" src={images[i]} alt={`${alt} (${i + 1}/${images.length})`}
        loading="lazy" onDoubleClick={onDoubleClick} />
      {i > 0 && <button className="carousel-btn left" onClick={() => setI(i - 1)} aria-label="Foto anterior"><ChevronLeft size={20} /></button>}
      {i < images.length - 1 && <button className="carousel-btn right" onClick={() => setI(i + 1)} aria-label="Foto siguiente"><ChevronRight size={20} /></button>}
      <span className="carousel-count">{i + 1}/{images.length}</span>
      <span className="carousel-dots">
        {images.map((_, n) => <span key={n} className={n === i ? 'on' : ''} />)}
      </span>
    </div>
  );
}

function Poll({ me, post, act }) {
  const options = post.metadata.poll.options;
  const votes = post.pollVotes || [];
  const mine = votes.find((v) => v.user_id === me.id)?.option_index;
  const total = votes.length;
  return (
    <div className="poll">
      {post.metadata.poll.question && <p className="poll-q">{post.metadata.poll.question}</p>}
      {options.map((opt, i) => {
        const count = votes.filter((v) => v.option_index === i).length;
        const pct = total ? Math.round((count / total) * 100) : 0;
        return (
          <button key={i} className={mine === i ? 'poll-opt mine' : 'poll-opt'}
            onClick={() => act(() => api.votePoll(me.id, post.id, i))}>
            <span className="poll-bar" style={{ width: `${pct}%` }} />
            <span className="poll-label">{opt}{mine === i ? ' ✓' : ''}</span>
            <span className="poll-pct">{total ? `${pct}%` : ''}</span>
          </button>
        );
      })}
      <small className="muted">{total} {total === 1 ? 'voto' : 'votos'}</small>
    </div>
  );
}

/* ---------------- crear ---------------- */
function CreatePost({ me, onClose, onCreated }) {
  const [type, setType] = useState('photo');
  const [form, setForm] = useState({
    caption: '', body: '', title: '', location: '', imageUrl: '',
    activity: 'Tenis', duration_min: '', distance_km: '', intensity: 'Media',
    kind: 'Película', subject: '', rating: 4, starts_at: '', capacity: '', pollQuestion: '', pollOptions: '',
  });
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const pickFile = (e) => {
    const picked = [...(e.target.files || [])].slice(0, 10);
    if (!picked.length) return;
    setFiles(picked); setForm({ ...form, imageUrl: '' });
    setPreview(URL.createObjectURL(picked[0]));
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const uploaded = [];
      for (const f of files) uploaded.push(await api.uploadImage(me.id, f));
      const image_url = uploaded[0] || form.imageUrl.trim();
      if (type === 'photo' && !image_url) throw new Error('Elige una foto o pega la URL de una imagen.');
      if (type === 'text' && !form.body.trim()) throw new Error('Escribe algo primero.');
      if (type === 'review' && !form.subject.trim()) throw new Error('Di qué estás reseñando.');
      if (type === 'event' && (!form.title.trim() || !form.starts_at)) throw new Error('El evento necesita título, fecha y hora.');
      const pollOptions = form.pollOptions.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6);
      const metadata = type === 'text' && pollOptions.length > 1
        ? { poll: { question: form.pollQuestion.trim(), options: pollOptions } }
        : type === 'photo' && uploaded.length > 1
          ? { media: uploaded }
          : type === 'activity'
        ? { activity: form.activity, duration_min: Number(form.duration_min) || null, distance_km: Number(form.distance_km) || null, intensity: form.intensity }
        : type === 'review'
          ? { kind: form.kind, subject: form.subject.trim(), rating: form.rating }
          : type === 'event'
            ? { starts_at: new Date(form.starts_at).toISOString(), capacity: Number(form.capacity) || null }
            : {};
      await api.createPost(me.id, {
        post_type: type, image_url, caption: form.caption.trim(),
        body: form.body.trim(), title: form.title.trim(),
        location: form.location.trim(), metadata,
      });
      onCreated();
    } catch (err) {
      setError(err.message || 'No se ha podido publicar.');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="modal-head">
          <h2>Crear en Qrew</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={22} /></button>
        </header>
        <div className="type-picker">
          {Object.entries(TYPE_LABEL).map(([id, label]) => (
            <button key={id} type="button" className={type === id ? 'chip active' : 'chip'} onClick={() => setType(id)}>
              {label}
            </button>
          ))}
        </div>

        {type === 'event' && <input placeholder="Título del evento *" value={form.title} onChange={set('title')} required />}
        {type === 'review' && (
          <>
            <div className="form-row">
              <select value={form.kind} onChange={set('kind')} aria-label="Tipo de reseña">
                <option>Película</option><option>Serie</option><option>Libro</option><option>Juego</option>
              </select>
              <input placeholder="Título de la obra *" value={form.subject} onChange={set('subject')} required />
            </div>
            <label className="stars-label">Tu nota <Stars value={form.rating} onChange={(r) => setForm({ ...form, rating: r })} /></label>
          </>
        )}
        {type === 'activity' && (
          <>
            <div className="form-row">
              <select value={form.activity} onChange={set('activity')} aria-label="Actividad">
                {['Tenis', 'Gimnasio', 'Correr', 'Ciclismo', 'Natación', 'Senderismo', 'Fútbol', 'Pádel', 'Yoga', 'Otra'].map((a) => <option key={a}>{a}</option>)}
              </select>
              <input type="number" min="0" placeholder="Duración (min)" value={form.duration_min} onChange={set('duration_min')} />
            </div>
            <div className="form-row">
              <input type="number" min="0" step="0.1" placeholder="Distancia (km)" value={form.distance_km} onChange={set('distance_km')} />
              <select value={form.intensity} onChange={set('intensity')} aria-label="Intensidad">
                <option>Suave</option><option>Media</option><option>Fuerte</option>
              </select>
            </div>
          </>
        )}
        {type === 'event' && (
          <div className="form-row">
            <input type="datetime-local" value={form.starts_at} onChange={set('starts_at')} required aria-label="Fecha y hora" />
            <input type="number" min="1" placeholder="Plazas (opcional)" value={form.capacity} onChange={set('capacity')} />
          </div>
        )}

        {(preview || form.imageUrl) && <img className="create-preview" src={preview || form.imageUrl} alt="Vista previa" />}
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={pickFile} />
        <button type="button" className="btn-secondary" onClick={() => fileRef.current.click()}>
          <ImagePlus size={18} /> {files.length > 1 ? `${files.length} fotos elegidas (carrusel)` : type === 'photo' ? 'Elegir fotos *' : 'Añadir foto (opcional)'}
        </button>
        <input placeholder="…o pega la URL de una imagen" value={form.imageUrl}
          onChange={(e) => { setForm({ ...form, imageUrl: e.target.value }); setFiles([]); setPreview(''); }} />

        {type !== 'text' && (
          <input placeholder={type === 'photo' ? 'Pie de foto…' : 'Resumen corto…'} value={form.caption} onChange={set('caption')} />
        )}
        <textarea rows={type === 'text' ? 6 : 3}
          placeholder={type === 'text' ? '¿Qué quieres contar a tu Qrew?' : type === 'event' ? 'Qué se hará, qué hay que llevar…' : 'Cuéntalo con tus palabras…'}
          value={form.body} onChange={set('body')} />
        {type === 'text' && (
          <>
            <input placeholder="Pregunta de encuesta (opcional)" value={form.pollQuestion} onChange={set('pollQuestion')} />
            <textarea rows={3} placeholder={'Opciones de la encuesta, una por línea\nSí\nNo'} value={form.pollOptions} onChange={set('pollOptions')} />
          </>
        )}
        {(type === 'photo' || type === 'event' || type === 'activity') && (
          <input placeholder="Ubicación (opcional)" value={form.location} onChange={set('location')} />
        )}
        {error && <p className="error-box">{error}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? 'Publicando…' : 'Publicar en Qrew'}</button>
      </form>
    </div>
  );
}

/* ---------------- explorar ---------------- */
function Explore({ me, data, ctx, refresh, goProfile, navigate }) {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('todo');
  const query = q.trim().toLowerCase().replace(/^#/, '');
  const users = data.users.filter((u) => !query
    || u.username.toLowerCase().includes(query)
    || (u.full_name || '').toLowerCase().includes(query));
  const posts = data.posts.filter((p) => ctx.canSee(p.author) && (!query
    || (p.caption || '').toLowerCase().includes(query)
    || (p.body || '').toLowerCase().includes(query)
    || (p.title || '').toLowerCase().includes(query)
    || (p.metadata?.subject || '').toLowerCase().includes(query)
    || (p.location || '').toLowerCase().includes(query)));
  const tags = useMemo(() => {
    const count = {};
    data.posts.forEach((p) => {
      `${p.caption || ''} ${p.body || ''}`.match(/#[\wáéíóúñ]+/gi)?.forEach((t) => {
        const key = t.slice(1).toLowerCase();
        count[key] = (count[key] || 0) + 1;
      });
    });
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [data.posts]);

  return (
    <section className="page">
      <h2 className="page-title">Explorar</h2>
      <div className="search-box">
        <Search size={19} />
        <input placeholder="Personas, planes, reseñas, #etiquetas…" value={q}
          onChange={(e) => setQ(e.target.value)} autoFocus />
        {q && <button className="icon-btn" onClick={() => setQ('')} aria-label="Limpiar"><X size={17} /></button>}
      </div>
      <div className="filter-row">
        {[['todo', 'Todo'], ['personas', 'Personas'], ['publicaciones', 'Publicaciones'], ['eventos', 'Eventos']].map(([id, label]) => (
          <button key={id} className={tab === id ? 'chip active' : 'chip'} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {!query && tags.length > 0 && (
        <div className="tag-cloud">
          {tags.map(([tag, n]) => (
            <button key={tag} className="chip" onClick={() => setQ(`#${tag}`)}>#{tag} · {n}</button>
          ))}
        </div>
      )}
      {(tab === 'todo' || tab === 'personas') && (
        <>
          {tab === 'todo' && <h3 className="side-title">Personas</h3>}
          {users.length === 0 && <p className="empty">Sin personas para «{q}».</p>}
          {users.slice(0, tab === 'todo' ? 6 : 50).map((u) => (
            <FollowRow key={u.id} me={me} user={u} ctx={ctx} refresh={refresh} goProfile={goProfile} />
          ))}
        </>
      )}
      {(tab === 'todo' || tab === 'publicaciones' || tab === 'eventos') && (
        <>
          {tab === 'todo' && <h3 className="side-title">Publicaciones</h3>}
          {(tab === 'eventos' ? posts.filter((p) => p.post_type === 'event') : posts).length === 0
            && <p className="empty">Sin publicaciones para «{q}».</p>}
          {(tab === 'eventos' ? posts.filter((p) => p.post_type === 'event') : posts)
            .slice(0, tab === 'todo' ? 10 : 50)
            .map((p) => <PostCard key={p.id} me={me} post={p} refresh={refresh} goProfile={goProfile} navigate={navigate} />)}
        </>
      )}
    </section>
  );
}

/* ---------------- notificaciones ---------------- */
const NOTIF_TEXT = {
  like: 'le ha dado me gusta a tu publicación',
  comment: 'ha comentado tu publicación',
  follow: 'ha empezado a seguirte',
  follow_request: 'quiere seguirte',
  follow_accepted: 'ha aceptado tu solicitud',
  event_join: 'se ha apuntado a tu evento',
  message: 'te ha enviado un mensaje',
};

function Notifications({ me, data, refresh, goProfile, navigate }) {
  const requests = data.follows.filter((f) => f.following_id === me.id && f.status === 'pending');
  useEffect(() => {
    if (data.notifications.some((n) => !n.is_read)) {
      const t = setTimeout(async () => { await api.markNotificationsRead(me.id); await refresh(); }, 1200);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="page">
      <h2 className="page-title">Notificaciones</h2>
      {requests.length > 0 && (
        <>
          <h3 className="side-title">Solicitudes de seguimiento</h3>
          {requests.map((f) => {
            const user = data.usersById[f.follower_id];
            if (!user) return null;
            return (
              <div className="user-row" key={f.follower_id}>
                <button className="user-row-main" onClick={() => goProfile(user.username)}>
                  <Avatar user={user} size={46} />
                  <span className="user-meta"><b>{user.username}</b><small>{user.full_name}</small></span>
                </button>
                <button className="btn-primary small" onClick={async () => { await api.respondFollowRequest(me.id, f.follower_id, true); await refresh(); }}>
                  <Check size={15} /> Aceptar
                </button>
                <button className="btn-secondary small" onClick={async () => { await api.respondFollowRequest(me.id, f.follower_id, false); await refresh(); }}>
                  Rechazar
                </button>
              </div>
            );
          })}
        </>
      )}
      {data.notifications.length === 0 && requests.length === 0 && (
        <div className="empty-card">
          <Bell size={34} />
          <p>Aún no tienes notificaciones. Cuando tu Qrew interactúe contigo, lo verás aquí.</p>
        </div>
      )}
      {data.notifications.map((n) => (
        <button key={n.id} className={n.is_read ? 'notif-row' : 'notif-row unread'}
          onClick={() => {
            if (n.type === 'message') navigate({ name: 'messages' });
            else if (n.actor) goProfile(n.actor.username);
          }}>
          <Avatar user={n.actor} size={44} />
          <span className="notif-text">
            <b>{n.actor?.username || 'Alguien'}</b> {NOTIF_TEXT[n.type] || 'ha interactuado contigo'}
            {n.body ? <span className="notif-body">«{n.body.slice(0, 90)}»</span> : null}
            <small>{timeAgo(n.created_at)}</small>
          </span>
          {!n.is_read && <span className="unread-dot" />}
        </button>
      ))}
    </section>
  );
}

/* ---------------- mensajes ---------------- */
function Messages({ me, data, ctx, refresh, goProfile }) {
  const [openId, setOpenId] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const open = data.conversations.find((c) => c.id === openId);

  if (open) {
    return <Chat me={me} conv={open} refresh={refresh} goProfile={goProfile} onBack={() => setOpenId(null)} />;
  }
  return (
    <section className="page">
      <div className="page-head">
        <h2 className="page-title">Mensajes</h2>
        <button className="btn-primary small" onClick={() => setShowNew(true)}>Nuevo chat</button>
      </div>
      {data.conversations.length === 0 && (
        <div className="empty-card">
          <MessageCircle size={34} />
          <p>Todavía no tienes conversaciones. Empieza una con tu Qrew.</p>
        </div>
      )}
      {data.conversations.map((c) => {
        const others = c.members.filter((u) => u.id !== me.id);
        const title = c.is_group ? (c.title || others.map((u) => u.username).join(', '))
          : others[0]?.username || 'Conversación';
        const last = c.messages[c.messages.length - 1];
        return (
          <button key={c.id} className="conv-row" onClick={() => setOpenId(c.id)}>
            {c.is_group
              ? <span className="avatar avatar-fallback group-avatar"><Users size={20} /></span>
              : <Avatar user={others[0]} size={50} />}
            <span className="conv-meta">
              <b>{title}</b>
              <small>{last ? `${last.user_id === me.id ? 'Tú: ' : c.is_group ? `${last.author?.username}: ` : ''}${last.body}` : 'Di hola 👋'}</small>
            </span>
            {last && <small className="muted">{timeAgo(last.created_at)}</small>}
          </button>
        );
      })}
      {showNew && (
        <NewChat me={me} data={data} onClose={() => setShowNew(false)}
          onCreated={async (id) => { setShowNew(false); await refresh(); setOpenId(id); }} />
      )}
    </section>
  );
}

function NewChat({ me, data, onClose, onCreated }) {
  const [selected, setSelected] = useState([]);
  const [title, setTitle] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const users = data.users.filter((u) => u.id !== me.id
    && (u.username.toLowerCase().includes(q.toLowerCase()) || (u.full_name || '').toLowerCase().includes(q.toLowerCase())));
  const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>Nuevo chat</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={22} /></button>
        </header>
        <p className="muted small">Elige una persona o varias para crear un grupo.</p>
        <input placeholder="Buscar personas…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="pick-list">
          {users.map((u) => (
            <button key={u.id} className={selected.includes(u.id) ? 'pick-row selected' : 'pick-row'}
              onClick={() => toggle(u.id)}>
              <Avatar user={u} size={40} />
              <span className="user-meta"><b>{u.username}</b><small>{u.full_name}</small></span>
              {selected.includes(u.id) && <Check size={18} />}
            </button>
          ))}
        </div>
        {selected.length > 1 && (
          <input placeholder="Nombre del grupo" value={title} onChange={(e) => setTitle(e.target.value)} />
        )}
        <button className="btn-primary" disabled={busy || selected.length === 0}
          onClick={async () => {
            setBusy(true);
            try { onCreated(await api.startConversation(me.id, selected, title.trim())); }
            catch (e) { alert(e.message); setBusy(false); }
          }}>
          {selected.length > 1 ? 'Crear grupo' : 'Empezar conversación'}
        </button>
      </div>
    </div>
  );
}

function Chat({ me, conv, refresh, goProfile, onBack }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const others = conv.members.filter((u) => u.id !== me.id);
  const title = conv.is_group ? (conv.title || others.map((u) => u.username).join(', ')) : others[0]?.username;

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [conv.messages.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    const body = text.trim();
    setText('');
    try { await api.sendMessage(me.id, conv.id, body); await refresh(); }
    catch (err) { alert(err.message); setText(body); }
    finally { setBusy(false); }
  };

  return (
    <section className="chat-page">
      <header className="chat-head">
        <button className="icon-btn" onClick={onBack} aria-label="Volver"><ChevronLeft size={24} /></button>
        {conv.is_group
          ? <span className="avatar avatar-fallback group-avatar small"><Users size={17} /></span>
          : <Avatar user={others[0]} size={38} />}
        <button className="user-meta chat-title" onClick={() => !conv.is_group && goProfile(others[0]?.username)}>
          <b>{title}</b>
          <small>{conv.is_group ? conv.members.map((u) => u.username).join(', ') : others[0]?.full_name}</small>
        </button>
      </header>
      <div className="chat-messages">
        {conv.messages.length === 0 && <p className="empty">Di hola 👋</p>}
        {conv.messages.map((m) => (
          <div key={m.id} className={m.user_id === me.id ? 'bubble-row mine' : 'bubble-row'}>
            {conv.is_group && m.user_id !== me.id && <Avatar user={m.author} size={28} />}
            <div className={m.user_id === me.id ? 'bubble mine' : 'bubble'}>
              {conv.is_group && m.user_id !== me.id && <small className="bubble-author">{m.author?.username}</small>}
              <p>{m.body}</p>
              <small className="bubble-time">{new Date(m.created_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</small>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form className="chat-form" onSubmit={send}>
        <input placeholder="Escribe un mensaje…" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        <button className="send-btn" disabled={busy || !text.trim()} aria-label="Enviar"><Send size={19} /></button>
      </form>
    </section>
  );
}

/* ---------------- perfil ---------------- */
function Profile({ me, data, ctx, username, refresh, goProfile, navigate, setStoryUser, onMeUpdated, onSignOut }) {
  const user = data.users.find((u) => u.username === username);
  const [tab, setTab] = useState('todo');
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(null);
  const [hlViewer, setHlViewer] = useState(null);
  if (!user) return <section className="page"><p className="empty">Usuario no encontrado.</p></section>;

  const isMe = user.id === me.id;
  const status = ctx.followStatus(user.id);
  const visible = ctx.canSee(user);
  const mine = data.posts.filter((p) => p.user_id === user.id);
  const saved = data.posts.filter((p) => p.saved);
  const highlights = data.highlights.filter((h) => h.user_id === user.id);
  const hasStory = data.stories.some((s) => s.user_id === user.id);
  const tabs = [
    ['todo', 'Todo'], ['photo', 'Fotos'], ['text', 'Texto'], ['activity', 'Actividades'],
    ['review', 'Reseñas'], ['event', 'Eventos'], ...(isMe ? [['saved', 'Guardados']] : []),
  ];
  const shown = tab === 'saved' ? saved : tab === 'todo' ? mine : mine.filter((p) => p.post_type === tab);

  const messageUser = async () => {
    const id = await api.startConversation(me.id, [user.id]);
    await refresh();
    navigate({ name: 'messages' });
    return id;
  };

  return (
    <section className="page profile">
      {user.cover_url && <img className="profile-cover" src={user.cover_url} alt="" />}
      <header className="profile-head">
        <button className="profile-avatar-btn" disabled={!hasStory || !visible}
          onClick={() => setStoryUser(user.id)} aria-label={hasStory ? 'Ver historia' : 'Foto de perfil'}>
          <Avatar user={user} size={92} ring={hasStory && visible} />
        </button>
        <div className="profile-info">
          <div className="profile-title">
            <h2>{user.username}{user.is_private && <Lock size={15} className="inline-icon" />}</h2>
            {isMe ? (
              <>
                <button className="btn-secondary small" onClick={() => setEditing(true)}>Editar perfil</button>
                <button className="btn-secondary small" onClick={() => navigate({ name: 'settings' })}>Ajustes</button>
              </>
            ) : (
              <>
                <button className={status ? 'btn-secondary small' : 'btn-primary small'}
                  onClick={async () => { await api.toggleFollow(me, user, status); await refresh(); }}>
                  {status === 'accepted' ? 'Siguiendo' : status === 'pending' ? 'Solicitado' : user.is_private ? 'Solicitar seguir' : 'Seguir'}
                </button>
                <button className="btn-secondary small" onClick={messageUser}>Mensaje</button>
              </>
            )}
          </div>
          <ul className="profile-stats">
            <li><b>{mine.length}</b> publicaciones</li>
            <li><b>{ctx.followersOf(user.id)}</b> seguidores</li>
            <li><b>{ctx.followingOf(user.id)}</b> seguidos</li>
          </ul>
          <p className="profile-name">{user.full_name}</p>
          {user.bio && <p className="profile-bio"><RichText text={user.bio} onProfile={goProfile} /></p>}
          {user.website && (
            <a className="profile-web" href={user.website.startsWith('http') ? user.website : `https://${user.website}`}
              target="_blank" rel="noreferrer">{user.website}</a>
          )}
        </div>
      </header>

      {visible && highlights.length > 0 && (
        <div className="highlights-row">
          {highlights.map((h) => (
            <button key={h.id} className="highlight-item" onClick={() => setHlViewer(h)}>
              {h.cover_url
                ? <img className="avatar highlight-cover" src={h.cover_url} alt="" />
                : <span className="avatar avatar-fallback highlight-cover"><Sparkles size={20} /></span>}
              <small>{h.title}</small>
            </button>
          ))}
        </div>
      )}

      {!visible ? (
        <div className="empty-card">
          <Lock size={34} />
          <p><b>Esta cuenta es privada.</b></p>
          <p className="muted">Sigue a {user.username} para ver sus fotos, actividades, reseñas y eventos.</p>
        </div>
      ) : (
        <>
          <div className="filter-row">
            {tabs.map(([id, label]) => (
              <button key={id} className={tab === id ? 'chip active' : 'chip'} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>
          {shown.length === 0
            ? <p className="empty">Nada por aquí todavía.</p>
            : tab === 'photo' || tab === 'todo'
              ? (
                <div className="grid">
                  {shown.map((p) => (
                    <button key={p.id} className="grid-item" onClick={() => setSelected(p)}>
                      {p.image_url
                        ? <img src={p.image_url} alt={p.caption || p.title || ''} loading="lazy" />
                        : <span className="grid-text">{p.title || p.body?.slice(0, 90) || p.caption}</span>}
                      <span className="grid-overlay">
                        <Heart size={14} fill="currentColor" /> {p.likes.length}
                        <MessageCircle size={14} /> {p.comments.length}
                        <em>{TYPE_LABEL[p.post_type]}</em>
                      </span>
                    </button>
                  ))}
                </div>
              )
              : shown.map((p) => (
                <PostCard key={p.id} me={me} post={p} refresh={refresh} goProfile={goProfile} navigate={navigate} />
              ))}
        </>
      )}

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal modal-post" onClick={(e) => e.stopPropagation()}>
            <PostCard me={me} post={data.posts.find((p) => p.id === selected.id) || selected}
              refresh={refresh} goProfile={goProfile} navigate={navigate} />
          </div>
        </div>
      )}
      {hlViewer && (
        <HighlightViewer highlight={hlViewer} onClose={() => setHlViewer(null)} />
      )}
      {editing && (
        <EditProfile me={me} onClose={() => setEditing(false)}
          onSaved={async (u) => { setEditing(false); onMeUpdated(u); await refresh(); }} />
      )}
    </section>
  );
}

function HighlightViewer({ highlight, onClose }) {
  const [i, setI] = useState(0);
  const story = highlight.stories[i];
  if (!story) {
    return (
      <div className="story-viewer" onClick={onClose}>
        <div className="empty-card"><p>Esta destacada aún no tiene historias.</p></div>
      </div>
    );
  }
  return (
    <div className="story-viewer" role="dialog" aria-label={highlight.title}>
      <div className="story-frame">
        <img src={story.image_url} alt={story.caption || highlight.title} />
        <div className="story-progress">
          {highlight.stories.map((s, n) => <span key={s.id} className={n < i ? 'done' : n === i ? 'current' : ''} />)}
        </div>
        <header className="story-head">
          <span className="user-meta light"><b>{highlight.title}</b></span>
          <button className="icon-btn light" onClick={onClose} aria-label="Cerrar"><X size={24} /></button>
        </header>
        {story.caption && <p className="story-caption">{story.caption}</p>}
        <button className="story-nav left" onClick={() => setI(Math.max(0, i - 1))} aria-label="Anterior"><ChevronLeft size={28} /></button>
        <button className="story-nav right"
          onClick={() => (i + 1 < highlight.stories.length ? setI(i + 1) : onClose())} aria-label="Siguiente">
          <ChevronRight size={28} />
        </button>
      </div>
    </div>
  );
}

function EditProfile({ me, onClose, onSaved }) {
  const [form, setForm] = useState({
    full_name: me.full_name || '', bio: me.bio || '',
    avatar_url: me.avatar_url || '', cover_url: me.cover_url || '', website: me.website || '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const avatarRef = useRef(null);
  const coverRef = useRef(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const upload = (key) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { setForm({ ...form, [key]: await api.uploadImage(me.id, file) }); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError('');
        try { onSaved(await api.updateProfile(me.id, form)); }
        catch (err) { setError(err.message || 'No se ha podido guardar.'); }
        finally { setBusy(false); }
      }}>
        <header className="modal-head">
          <h2>Editar perfil</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={22} /></button>
        </header>
        <div className="edit-avatar-row">
          <Avatar user={{ ...me, avatar_url: form.avatar_url }} size={72} />
          <div>
            <button type="button" className="btn-secondary small" onClick={() => avatarRef.current.click()}>Cambiar foto</button>
            <button type="button" className="btn-secondary small" onClick={() => coverRef.current.click()}>Foto de portada</button>
          </div>
          <input ref={avatarRef} type="file" accept="image/*" hidden onChange={upload('avatar_url')} />
          <input ref={coverRef} type="file" accept="image/*" hidden onChange={upload('cover_url')} />
        </div>
        {form.cover_url && <img className="create-preview" src={form.cover_url} alt="Portada" />}
        <label>Nombre<input value={form.full_name} onChange={set('full_name')} /></label>
        <label>Biografía<textarea value={form.bio} onChange={set('bio')} rows={3} maxLength={220} /></label>
        <label>Sitio web<input placeholder="tusitio.es" value={form.website} onChange={set('website')} /></label>
        {error && <p className="error-box">{error}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </div>
  );
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/* ---------------- ajustes ---------------- */
function SettingsPage({ me, themePref, setThemePref, refresh, onMeUpdated, onSignOut }) {
  const [busy, setBusy] = useState(false);
  const [installEvent, setInstallEvent] = useState(null);
  const [notifState, setNotifState] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallEvent(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const togglePrivate = async () => {
    setBusy(true);
    try {
      const updated = await api.updateProfile(me.id, { is_private: !me.is_private });
      onMeUpdated(updated);
      await refresh();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  return (
    <section className="page settings">
      <h2 className="page-title">Ajustes</h2>

      <div className="settings-card">
        <h3>Tema</h3>
        <p className="muted small">Automático sigue el ajuste claro/oscuro de tu dispositivo.</p>
        <div className="segmented">
          {[['auto', 'Automático', MonitorSmartphone], ['light', 'Claro', Sun], ['dark', 'Oscuro', Moon]].map(([id, label, Icon]) => (
            <button key={id} className={themePref === id ? 'segment active' : 'segment'} onClick={() => setThemePref(id)}>
              <Icon size={17} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="settings-card">
        <h3>Privacidad</h3>
        <div className="settings-row">
          <span>
            <b>{me.is_private ? <><Lock size={15} className="inline-icon" /> Cuenta privada</> : <><Globe size={15} className="inline-icon" /> Cuenta pública</>}</b>
            <small>{me.is_private
              ? 'Solo tus seguidores aprobados ven tu contenido.'
              : 'Cualquiera puede ver tu contenido y seguirte al instante.'}</small>
          </span>
          <button className={me.is_private ? 'switch on' : 'switch'} disabled={busy}
            onClick={togglePrivate} aria-label="Cambiar privacidad" aria-pressed={!!me.is_private}>
            <span />
          </button>
        </div>
      </div>

      <div className="settings-card">
        <h3>Qrew en tu móvil</h3>
        {standalone
          ? <p className="muted small">Ya estás usando Qrew como app instalada 🎉</p>
          : installEvent
            ? <button className="btn-primary small" onClick={async () => { installEvent.prompt(); await installEvent.userChoice; setInstallEvent(null); }}>
                <Download size={16} /> Instalar Qrew
              </button>
            : <p className="muted small">{isIOS
                ? 'En iPhone: pulsa Compartir en Safari y elige «Añadir a pantalla de inicio». Así también podrás activar las notificaciones.'
                : 'Abre el menú de tu navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio».'}</p>}
        <div className="settings-row">
          <span>
            <b>Notificaciones del dispositivo</b>
            <small>{notifState === 'granted' ? 'Activadas en este dispositivo.'
              : notifState === 'denied' ? 'Bloqueadas en el navegador; actívalas en sus ajustes.'
                : notifState === 'unsupported' ? 'Este navegador no las admite aquí.' + (isIOS && !standalone ? ' Instala Qrew primero.' : '')
                  : 'Recibe avisos aunque no tengas Qrew abierta.'}</small>
          </span>
          {notifState === 'default' && (
            <button className="btn-secondary small" onClick={async () => {
              const res = await Notification.requestPermission();
              setNotifState(res);
              if (res === 'granted' && 'serviceWorker' in navigator && 'PushManager' in window) {
                try {
                  const reg = await navigator.serviceWorker.ready;
                  const sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
                  });
                  await api.savePushSubscription(me.id, sub);
                } catch { /* el permiso queda activado igualmente */ }
              }
            }}>Activar</button>
          )}
        </div>
      </div>

      <div className="settings-card">
        <h3>Cuenta</h3>
        <p className="muted small">@{me.username}{isDemo ? ' · modo demo local' : ''}</p>
        <button className="btn-secondary" onClick={onSignOut}><LogOut size={16} /> Cerrar sesión</button>
      </div>
    </section>
  );
}
