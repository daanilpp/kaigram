import { useCallback, useEffect, useRef, useState } from 'react';
import { api, isDemo } from './store.js';

/* ---------- utilidades ---------- */
const initials = (u) => (u?.full_name || u?.username || '?').trim().slice(0, 1).toUpperCase();
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `hace ${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString('es-ES');
}
function Avatar({ user, size = 40 }) {
  return user?.avatar_url
    ? <img className="avatar" style={{ width: size, height: size }} src={user.avatar_url} alt={user.username} />
    : <span className="avatar avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.45 }}>{initials(user)}</span>;
}

/* ---------- app ---------- */
export default function App() {
  const [me, setMe] = useState(undefined); // undefined = cargando, null = sin sesión
  const [posts, setPosts] = useState([]);
  const [users, setUsers] = useState([]);
  const [follows, setFollows] = useState([]);
  const [view, setView] = useState({ name: 'feed' });
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const [p, u, f] = await Promise.all([api.listPosts(), api.listUsers(), api.followsData()]);
    setPosts(p); setUsers(u); setFollows(f);
  }, []);

  useEffect(() => {
    api.currentUser().then(async (user) => {
      setMe(user);
      if (user) await refresh();
    }).catch((e) => { setMe(null); setError(e.message); });
  }, [refresh]);

  if (me === undefined) return <div className="center-screen"><div className="logo">KaiGram</div><p>Cargando…</p></div>;
  if (!me) return <AuthScreen onAuth={async (user) => { setMe(user); await refresh(); }} />;

  const followingIds = new Set(follows.filter((f) => f.follower_id === me.id).map((f) => f.following_id));
  const followersOf = (id) => follows.filter((f) => f.following_id === id).length;
  const followingOf = (id) => follows.filter((f) => f.follower_id === id).length;

  const goProfile = (username) => setView({ name: 'profile', username });

  return (
    <div className="layout">
      <header className="topbar">
        <button className="logo logo-btn" onClick={() => setView({ name: 'feed' })}>KaiGram</button>
        <nav className="topnav">
          <button onClick={() => setView({ name: 'feed' })} aria-label="Inicio">⌂</button>
          <button onClick={() => setView({ name: 'search' })} aria-label="Buscar">⌕</button>
          <button onClick={() => setShowCreate(true)} aria-label="Crear publicación">＋</button>
          <button onClick={() => goProfile(me.username)} aria-label="Mi perfil"><Avatar user={me} size={28} /></button>
        </nav>
      </header>

      <aside className="sidebar">
        <button className="logo logo-btn" onClick={() => setView({ name: 'feed' })}>KaiGram</button>
        <nav>
          <button className={view.name === 'feed' ? 'active' : ''} onClick={() => setView({ name: 'feed' })}>⌂ <span>Inicio</span></button>
          <button className={view.name === 'search' ? 'active' : ''} onClick={() => setView({ name: 'search' })}>⌕ <span>Buscar</span></button>
          <button onClick={() => setShowCreate(true)}>＋ <span>Crear</span></button>
          <button className={view.name === 'profile' && view.username === me.username ? 'active' : ''} onClick={() => goProfile(me.username)}>
            <Avatar user={me} size={26} /> <span>Perfil</span>
          </button>
        </nav>
        <div className="sidebar-foot">
          {isDemo && <p className="demo-badge">Modo demo local</p>}
          <button className="link-btn" onClick={async () => { await api.signOut(); setMe(null); }}>Cerrar sesión</button>
        </div>
      </aside>

      <main className="main">
        {error && <p className="error-box">{error}</p>}
        {view.name === 'feed' && (
          <Feed
            me={me} posts={posts} users={users} followingIds={followingIds}
            onRefresh={refresh} onProfile={goProfile}
            onToggleFollow={async (target) => {
              await api.toggleFollow(me.id, target.id, followingIds.has(target.id));
              await refresh();
            }}
          />
        )}
        {view.name === 'search' && (
          <Search
            me={me} users={users} followingIds={followingIds} onProfile={goProfile}
            onToggleFollow={async (target) => {
              await api.toggleFollow(me.id, target.id, followingIds.has(target.id));
              await refresh();
            }}
          />
        )}
        {view.name === 'profile' && (
          <Profile
            me={me} username={view.username} posts={posts} users={users}
            followingIds={followingIds} followersOf={followersOf} followingOf={followingOf}
            onProfile={goProfile} onRefresh={refresh}
            onToggleFollow={async (target) => {
              await api.toggleFollow(me.id, target.id, followingIds.has(target.id));
              await refresh();
            }}
            onSignOut={async () => { await api.signOut(); setMe(null); }}
            onMeUpdated={(u) => setMe(u)}
          />
        )}
      </main>

      <nav className="bottombar">
        <button onClick={() => setView({ name: 'feed' })} aria-label="Inicio">⌂</button>
        <button onClick={() => setView({ name: 'search' })} aria-label="Buscar">⌕</button>
        <button onClick={() => setShowCreate(true)} aria-label="Crear publicación">＋</button>
        <button onClick={() => goProfile(me.username)} aria-label="Mi perfil"><Avatar user={me} size={28} /></button>
      </nav>

      {showCreate && (
        <CreatePost
          me={me}
          onClose={() => setShowCreate(false)}
          onCreated={async () => { setShowCreate(false); setView({ name: 'feed' }); await refresh(); }}
        />
      )}
    </div>
  );
}

/* ---------- autenticación ---------- */
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', username: '', full_name: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const user = mode === 'login'
        ? await api.signIn(form)
        : await api.signUp({ ...form, username: form.username.trim().toLowerCase().replace(/\s+/g, '_') });
      onAuth(user);
    } catch (err) {
      setError(err.message || 'Algo ha fallado.');
    } finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <div className="logo logo-big">KaiGram</div>
        <p className="auth-sub">Tu red social, sencilla y tuya.</p>
        {mode === 'register' && (
          <>
            <input placeholder="Nombre completo" value={form.full_name} onChange={set('full_name')} required />
            <input placeholder="Nombre de usuario" value={form.username} onChange={set('username')} required pattern="[A-Za-z0-9_]+" title="Solo letras, números y guion bajo" />
          </>
        )}
        <input type="email" placeholder="Email" value={form.email} onChange={set('email')} required />
        <input type="password" placeholder="Contraseña" value={form.password} onChange={set('password')} required minLength={6} />
        {error && <p className="error-box">{error}</p>}
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Un momento…' : mode === 'login' ? 'Iniciar sesión' : 'Registrarme'}
        </button>
        {isDemo && mode === 'login' && (
          <p className="demo-hint">Modo demo: entra con <b>daniel@demo.local</b> / <b>demo1234</b> o crea tu cuenta.</p>
        )}
        <p className="auth-switch">
          {mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}{' '}
          <button type="button" className="link-btn" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Regístrate' : 'Inicia sesión'}
          </button>
        </p>
      </form>
    </div>
  );
}

/* ---------- feed ---------- */
function Feed({ me, posts, users, followingIds, onRefresh, onProfile, onToggleFollow }) {
  const suggestions = users.filter((u) => u.id !== me.id && !followingIds.has(u.id)).slice(0, 5);
  return (
    <div className="feed-wrap">
      <section className="feed">
        {posts.length === 0 && <p className="empty">Todavía no hay publicaciones. ¡Crea la primera con el botón ＋!</p>}
        {posts.map((p) => (
          <PostCard key={p.id} me={me} post={p} onRefresh={onRefresh} onProfile={onProfile} />
        ))}
      </section>
      <aside className="suggestions">
        <button className="user-row" onClick={() => onProfile(me.username)}>
          <Avatar user={me} size={44} />
          <span className="user-meta"><b>{me.username}</b><small>{me.full_name}</small></span>
        </button>
        {suggestions.length > 0 && <h3>Sugerencias para ti</h3>}
        {suggestions.map((u) => (
          <div className="user-row" key={u.id}>
            <button className="user-row-main" onClick={() => onProfile(u.username)}>
              <Avatar user={u} size={40} />
              <span className="user-meta"><b>{u.username}</b><small>{u.full_name}</small></span>
            </button>
            <button className="link-btn" onClick={() => onToggleFollow(u)}>Seguir</button>
          </div>
        ))}
        {isDemo && <p className="demo-badge">Modo demo: datos guardados en este navegador</p>}
      </aside>
    </div>
  );
}

function PostCard({ me, post, onRefresh, onProfile }) {
  const [comment, setComment] = useState('');
  const [showComments, setShowComments] = useState(false);
  const liked = post.likes.some((l) => l.user_id === me.id);

  const like = async () => { await api.toggleLike(me.id, post.id, liked); await onRefresh(); };
  const sendComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    await api.addComment(me.id, post.id, comment.trim());
    setComment(''); setShowComments(true);
    await onRefresh();
  };

  return (
    <article className="post">
      <header className="post-head">
        <button className="user-row-main" onClick={() => onProfile(post.author?.username)}>
          <Avatar user={post.author} size={38} />
          <span className="user-meta">
            <b>{post.author?.username}</b>
            <small>{timeAgo(post.created_at)}</small>
          </span>
        </button>
        {post.user_id === me.id && (
          <button className="icon-btn" title="Eliminar publicación"
            onClick={async () => { if (confirm('¿Eliminar esta publicación?')) { await api.deletePost(post.id); await onRefresh(); } }}>
            🗑
          </button>
        )}
      </header>
      <img className="post-img" src={post.image_url} alt={post.caption || 'Publicación'} loading="lazy"
        onDoubleClick={() => { if (!liked) like(); }} />
      <div className="post-actions">
        <button className={liked ? 'icon-btn liked' : 'icon-btn'} onClick={like} aria-label="Me gusta">
          {liked ? '♥' : '♡'}
        </button>
        <button className="icon-btn" onClick={() => setShowComments(!showComments)} aria-label="Comentarios">💬</button>
      </div>
      <div className="post-body">
        <p><b>{post.likes.length} {post.likes.length === 1 ? 'me gusta' : 'me gusta'}</b></p>
        {post.caption && (
          <p><button className="link-btn bold" onClick={() => onProfile(post.author?.username)}>{post.author?.username}</button> {post.caption}</p>
        )}
        {post.comments.length > 0 && !showComments && (
          <button className="link-btn muted" onClick={() => setShowComments(true)}>
            Ver los {post.comments.length} comentarios
          </button>
        )}
        {showComments && post.comments.map((c) => (
          <p key={c.id}>
            <button className="link-btn bold" onClick={() => onProfile(c.author?.username)}>{c.author?.username}</button>{' '}
            {c.text} <small className="muted">{timeAgo(c.created_at)}</small>
          </p>
        ))}
        <form className="comment-form" onSubmit={sendComment}>
          <input placeholder="Añade un comentario…" value={comment} onChange={(e) => setComment(e.target.value)} />
          {comment.trim() && <button className="link-btn" type="submit">Publicar</button>}
        </form>
      </div>
    </article>
  );
}

/* ---------- crear publicación ---------- */
function CreatePost({ me, onClose, onCreated }) {
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [preview, setPreview] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f); setImageUrl('');
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const url = file ? await api.uploadImage(me.id, file) : imageUrl.trim();
      if (!url) throw new Error('Elige una foto o pega la URL de una imagen.');
      await api.createPost(me.id, { image_url: url, caption: caption.trim() });
      onCreated();
    } catch (err) {
      setError(err.message || 'No se ha podido publicar.');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="modal-head">
          <h2>Nueva publicación</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>
        {(preview || imageUrl) && <img className="create-preview" src={preview || imageUrl} alt="Vista previa" />}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        <button type="button" className="btn-secondary" onClick={() => fileRef.current.click()}>
          📷 Elegir foto del dispositivo
        </button>
        <p className="or">o pega la URL de una imagen</p>
        <input placeholder="https://…" value={imageUrl}
          onChange={(e) => { setImageUrl(e.target.value); setFile(null); setPreview(''); }} />
        <textarea placeholder="Escribe un pie de foto…" value={caption}
          onChange={(e) => setCaption(e.target.value)} rows={3} />
        {error && <p className="error-box">{error}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? 'Publicando…' : 'Publicar'}</button>
      </form>
    </div>
  );
}

/* ---------- buscar ---------- */
function Search({ me, users, followingIds, onProfile, onToggleFollow }) {
  const [q, setQ] = useState('');
  const results = users.filter((u) =>
    u.username.toLowerCase().includes(q.trim().toLowerCase()) ||
    (u.full_name || '').toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section className="page">
      <h2>Buscar</h2>
      <input className="search-input" placeholder="Busca por nombre o usuario…"
        value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      {results.length === 0 && <p className="empty">Sin resultados para «{q}».</p>}
      {results.map((u) => (
        <div className="user-row" key={u.id}>
          <button className="user-row-main" onClick={() => onProfile(u.username)}>
            <Avatar user={u} size={46} />
            <span className="user-meta"><b>{u.username}</b><small>{u.full_name}{u.bio ? ` · ${u.bio}` : ''}</small></span>
          </button>
          {u.id !== me.id && (
            <button className={followingIds.has(u.id) ? 'btn-secondary small' : 'btn-primary small'}
              onClick={() => onToggleFollow(u)}>
              {followingIds.has(u.id) ? 'Siguiendo' : 'Seguir'}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}

/* ---------- perfil ---------- */
function Profile({ me, username, posts, users, followingIds, followersOf, followingOf, onProfile, onRefresh, onToggleFollow, onSignOut, onMeUpdated }) {
  const user = users.find((u) => u.username === username);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(null);
  if (!user) return <section className="page"><p className="empty">Usuario no encontrado.</p></section>;

  const mine = posts.filter((p) => p.user_id === user.id);
  const isMe = user.id === me.id;
  const following = followingIds.has(user.id);

  return (
    <section className="page profile">
      <header className="profile-head">
        <Avatar user={user} size={92} />
        <div className="profile-info">
          <div className="profile-title">
            <h2>{user.username}</h2>
            {isMe
              ? <button className="btn-secondary small" onClick={() => setEditing(true)}>Editar perfil</button>
              : <button className={following ? 'btn-secondary small' : 'btn-primary small'}
                  onClick={() => onToggleFollow(user)}>
                  {following ? 'Siguiendo' : 'Seguir'}
                </button>}
          </div>
          <ul className="profile-stats">
            <li><b>{mine.length}</b> publicaciones</li>
            <li><b>{followersOf(user.id)}</b> seguidores</li>
            <li><b>{followingOf(user.id)}</b> seguidos</li>
          </ul>
          <p className="profile-name">{user.full_name}</p>
          {user.bio && <p className="profile-bio">{user.bio}</p>}
          {isMe && <button className="link-btn muted" onClick={onSignOut}>Cerrar sesión</button>}
        </div>
      </header>

      {mine.length === 0
        ? <p className="empty">Aún no hay publicaciones.</p>
        : (
          <div className="grid">
            {mine.map((p) => (
              <button key={p.id} className="grid-item" onClick={() => setSelected(p)}>
                <img src={p.image_url} alt={p.caption || ''} loading="lazy" />
                <span className="grid-overlay">♥ {p.likes.length} · 💬 {p.comments.length}</span>
              </button>
            ))}
          </div>
        )}

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal modal-post" onClick={(e) => e.stopPropagation()}>
            <PostCard me={me} post={posts.find((p) => p.id === selected.id) || selected}
              onRefresh={onRefresh} onProfile={onProfile} />
          </div>
        </div>
      )}
      {editing && (
        <EditProfile me={me} onClose={() => setEditing(false)}
          onSaved={async (u) => { setEditing(false); onMeUpdated(u); await onRefresh(); }} />
      )}
    </section>
  );
}

function EditProfile({ me, onClose, onSaved }) {
  const [form, setForm] = useState({ full_name: me.full_name || '', bio: me.bio || '', avatar_url: me.avatar_url || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      onSaved(await api.updateProfile(me.id, form));
    } catch (err) {
      setError(err.message || 'No se ha podido guardar.');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="modal-head">
          <h2>Editar perfil</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>
        <label>Nombre<input value={form.full_name} onChange={set('full_name')} /></label>
        <label>Biografía<textarea value={form.bio} onChange={set('bio')} rows={3} /></label>
        <label>URL de la foto de perfil<input placeholder="https://… (déjalo vacío para usar tu inicial)"
          value={form.avatar_url} onChange={set('avatar_url')} /></label>
        {error && <p className="error-box">{error}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </div>
  );
}
