// Capa de datos de Qrew.
// Con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY usa Supabase de verdad;
// sin ellas funciona en modo demo con datos de ejemplo en localStorage.
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isDemo = !SUPABASE_URL || !SUPABASE_ANON_KEY;
export const supabase = isDemo ? null : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const POST_TYPES = ['photo', 'text', 'activity', 'review', 'event'];
export const VAPID_PUBLIC_KEY = 'BERN9LAhlVv1HLAmgDHOs23EIr6gk_x3q9NFYC0eQrQ9x6H-zBJNwztDwg8kjVYT33uH4E60K2yzvPNjI6Z4xe4';

/* ------------------------------------------------------------------ */
/* Modo demo                                                           */
/* ------------------------------------------------------------------ */
const LS_KEY = 'qrew-demo-v2';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const hoursAhead = (h) => new Date(Date.now() + h * 3600e3).toISOString();

function seed() {
  const users = [
    { id: 'u-daniel', username: 'daniel', full_name: 'Daniel López', bio: 'Ingeniería Informática UPV · Alcoy 🎾', avatar_url: '', cover_url: '', website: '', is_private: false, email: 'daniel@demo.local', password: 'demo1234' },
    { id: 'u-corina', username: 'corina', full_name: 'Corina', bio: 'Alcoy · cocina y buena compañía 🍝', avatar_url: '', cover_url: '', website: '', is_private: false, email: 'corina@demo.local', password: 'demo1234' },
    { id: 'u-antonio', username: 'antonio', full_name: 'Antonio', bio: 'Mula, Murcia. Amigos de toda la vida.', avatar_url: '', cover_url: '', website: '', is_private: false, email: 'antonio@demo.local', password: 'demo1234' },
    { id: 'u-gines', username: 'gines', full_name: 'Ginés', bio: 'Cine, cine y más cine 🎬', avatar_url: '', cover_url: '', website: '', is_private: false, email: 'gines@demo.local', password: 'demo1234' },
    { id: 'u-cristobal', username: 'cristobal', full_name: 'Cristóbal', bio: 'Letterboxd es mi red social favorita (hasta ahora).', avatar_url: '', cover_url: '', website: '', is_private: true, email: 'cristobal@demo.local', password: 'demo1234' },
    { id: 'u-kai', username: 'kai', full_name: 'Kai', bio: 'Tu asistente, con kimono azul 👘', avatar_url: '', cover_url: '', website: '', is_private: false, email: 'kai@demo.local', password: 'demo1234' },
  ];
  const posts = [
    { id: 'p1', user_id: 'u-corina', post_type: 'photo', image_url: 'https://picsum.photos/seed/qrew-pasta/900/900', caption: 'Carbonara de la buena, con pecorino y yema 🍝', body: '', title: '', location: 'Alcoy', metadata: {}, created_at: hoursAgo(2) },
    { id: 'p2', user_id: 'u-daniel', post_type: 'activity', image_url: 'https://picsum.photos/seed/qrew-tenis/900/700', caption: 'Partido de tenis antes de estudiar', body: 'Buenas sensaciones con el revés hoy.', title: '', location: 'Alcoy', metadata: { activity: 'Tenis', duration_min: 60, intensity: 'Media' }, created_at: hoursAgo(5) },
    { id: 'p3', user_id: 'u-gines', post_type: 'review', image_url: 'https://picsum.photos/seed/qrew-cine/700/900', caption: '', body: 'Sesión de cine de domingo. Fotografía increíble y un final que se queda contigo.', title: '', location: '', metadata: { kind: 'Película', subject: 'La película del domingo', rating: 4.5 }, created_at: hoursAgo(9) },
    { id: 'p4', user_id: 'u-kai', post_type: 'text', image_url: '', caption: '', body: 'Estrenamos Qrew 🍑\n\nFotos, hilos, actividades, reseñas y planes con tu gente, todo en el mismo sitio. ¿Quién se apunta al primer evento?', title: '', location: '', metadata: {}, created_at: hoursAgo(12) },
    { id: 'p5', user_id: 'u-antonio', post_type: 'event', image_url: 'https://picsum.photos/seed/qrew-mula/900/700', caption: 'Atardecer y cena con la cuadrilla', body: 'Quedamos en la plaza, subimos a ver el atardecer y luego cenamos por el pueblo. Traed chaqueta.', title: 'Atardecer en Mula', location: 'Plaza del Ayuntamiento, Mula', metadata: { starts_at: hoursAhead(72), capacity: 12 }, created_at: hoursAgo(20) },
    { id: 'p6', user_id: 'u-daniel', post_type: 'photo', image_url: 'https://picsum.photos/seed/qrew-japon/900/900', caption: 'Algún día, Japón 🇯🇵', body: '', title: '', location: '', metadata: {}, created_at: hoursAgo(30) },
    { id: 'p7', user_id: 'u-corina', post_type: 'review', image_url: 'https://picsum.photos/seed/qrew-libro/700/900', caption: '', body: 'Lo empecé por curiosidad y no pude soltarlo. Perfecto para una tarde de domingo.', title: '', location: '', metadata: { kind: 'Libro', subject: 'El libro de la mesilla', rating: 5 }, created_at: hoursAgo(48) },
    { id: 'p8', user_id: 'u-gines', post_type: 'event', image_url: 'https://picsum.photos/seed/qrew-cineclub/900/700', caption: 'Cineclub en casa', body: 'Película sorpresa, palomitas y debate después. Plazas limitadas por el sofá.', title: 'Noche de cineclub', location: 'Casa de Ginés', metadata: { starts_at: hoursAhead(120), capacity: 6 }, created_at: hoursAgo(52) },
  ];
  return {
    users, posts,
    likes: [
      { user_id: 'u-daniel', post_id: 'p1' }, { user_id: 'u-kai', post_id: 'p1' },
      { user_id: 'u-corina', post_id: 'p2' }, { user_id: 'u-antonio', post_id: 'p5' },
      { user_id: 'u-daniel', post_id: 'p4' }, { user_id: 'u-gines', post_id: 'p4' },
    ],
    comments: [
      { id: 'c1', post_id: 'p1', user_id: 'u-daniel', text: 'Esa carbonara estaba increíble 😍', created_at: hoursAgo(1) },
      { id: 'c2', post_id: 'p4', user_id: 'u-corina', text: '¡Yo me apunto!', created_at: hoursAgo(11) },
      { id: 'c3', post_id: 'p5', user_id: 'u-daniel', text: 'Cuenta conmigo 🙋', created_at: hoursAgo(19) },
    ],
    follows: [
      { follower_id: 'u-daniel', following_id: 'u-corina', status: 'accepted' },
      { follower_id: 'u-daniel', following_id: 'u-kai', status: 'accepted' },
      { follower_id: 'u-daniel', following_id: 'u-gines', status: 'accepted' },
      { follower_id: 'u-corina', following_id: 'u-daniel', status: 'accepted' },
      { follower_id: 'u-antonio', following_id: 'u-daniel', status: 'accepted' },
      { follower_id: 'u-gines', following_id: 'u-daniel', status: 'accepted' },
      { follower_id: 'u-kai', following_id: 'u-daniel', status: 'accepted' },
    ],
    saves: [{ user_id: 'u-daniel', post_id: 'p3' }],
    stories: [
      { id: 's1', user_id: 'u-corina', image_url: 'https://picsum.photos/seed/qrew-story1/720/1280', caption: 'Cocinando 🍝', created_at: hoursAgo(1), expires_at: hoursAhead(23) },
      { id: 's2', user_id: 'u-gines', image_url: 'https://picsum.photos/seed/qrew-story2/720/1280', caption: 'Cine de hoy', created_at: hoursAgo(3), expires_at: hoursAhead(21) },
      { id: 's3', user_id: 'u-antonio', image_url: 'https://picsum.photos/seed/qrew-story3/720/1280', caption: 'Mula', created_at: hoursAgo(6), expires_at: hoursAhead(18) },
    ],
    highlights: [
      { id: 'h1', user_id: 'u-daniel', title: 'Tenis', cover_url: 'https://picsum.photos/seed/qrew-tenis/400/400', created_at: hoursAgo(100) },
    ],
    highlight_stories: [],
    conversations: [
      { id: 'conv1', title: '', is_group: false, created_by: 'u-daniel', created_at: hoursAgo(30) },
      { id: 'conv2', title: 'La cuadrilla', is_group: true, created_by: 'u-antonio', created_at: hoursAgo(90) },
    ],
    conversation_members: [
      { conversation_id: 'conv1', user_id: 'u-daniel' }, { conversation_id: 'conv1', user_id: 'u-corina' },
      { conversation_id: 'conv2', user_id: 'u-daniel' }, { conversation_id: 'conv2', user_id: 'u-antonio' },
      { conversation_id: 'conv2', user_id: 'u-gines' }, { conversation_id: 'conv2', user_id: 'u-cristobal' },
    ],
    messages: [
      { id: 'm1', conversation_id: 'conv1', user_id: 'u-corina', body: '¿Carbonara el domingo? 🍝', created_at: hoursAgo(3) },
      { id: 'm2', conversation_id: 'conv1', user_id: 'u-daniel', body: 'Hecho. Yo compro el pecorino.', created_at: hoursAgo(2.8) },
      { id: 'm3', conversation_id: 'conv2', user_id: 'u-antonio', body: 'He creado el evento del atardecer, apuntaros', created_at: hoursAgo(20) },
      { id: 'm4', conversation_id: 'conv2', user_id: 'u-gines', body: 'Yo llevo la cámara 📷', created_at: hoursAgo(19) },
    ],
    event_attendees: [
      { post_id: 'p5', user_id: 'u-antonio' }, { post_id: 'p5', user_id: 'u-daniel' },
      { post_id: 'p8', user_id: 'u-gines' },
    ],
    notifications: [
      { id: 'n1', user_id: 'u-daniel', actor_id: 'u-kai', type: 'like', post_id: 'p2', body: '', is_read: false, created_at: hoursAgo(4) },
      { id: 'n2', user_id: 'u-daniel', actor_id: 'u-corina', type: 'comment', post_id: 'p4', body: '¡Yo me apunto!', is_read: false, created_at: hoursAgo(11) },
    ],
    poll_votes: [],
    story_reactions: [],
    sessionUserId: null,
  };
}

function loadDemo() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* regenerar */ }
  const data = seed();
  saveDemo(data);
  return data;
}
function saveDemo(data) { localStorage.setItem(LS_KEY, JSON.stringify(data)); }
const publicUser = (u) => u && ({
  id: u.id, username: u.username, full_name: u.full_name, bio: u.bio,
  avatar_url: u.avatar_url, cover_url: u.cover_url || '', website: u.website || '',
  is_private: !!u.is_private, created_at: u.created_at,
});

/* ------------------------------------------------------------------ */
/* API unificada                                                       */
/* ------------------------------------------------------------------ */
const PROFILE_COLS = 'id, username, full_name, bio, avatar_url, cover_url, website, is_private, created_at';

async function fetchProfile(id, authUser) {
  const { data } = await supabase.from('profiles').select(PROFILE_COLS).eq('id', id).maybeSingle();
  if (data) return data;
  const meta = authUser?.user_metadata || {};
  const fallback = {
    id, username: meta.username || ('user_' + id.slice(0, 8)),
    full_name: meta.full_name || '', bio: '', avatar_url: '',
  };
  const { data: inserted } = await supabase.from('profiles').insert(fallback).select(PROFILE_COLS).single();
  return inserted || { ...fallback, cover_url: '', website: '', is_private: false };
}

async function safeQuery(promise, fallback = []) {
  try {
    const { data, error } = await promise;
    if (error) return fallback;
    return data ?? fallback;
  } catch { return fallback; }
}

export const api = {
  async currentUser() {
    if (isDemo) {
      const d = loadDemo();
      return publicUser(d.users.find((u) => u.id === d.sessionUserId)) || null;
    }
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return fetchProfile(data.user.id, data.user);
  },

  onAuthChange(cb) {
    if (isDemo) return () => {};
    const { data } = supabase.auth.onAuthStateChange(() => cb());
    return () => data.subscription.unsubscribe();
  },

  async signUp({ email, password, username, full_name }) {
    if (isDemo) {
      const d = loadDemo();
      if (d.users.some((u) => u.email === email)) throw new Error('Ese email ya está registrado.');
      if (d.users.some((u) => u.username === username)) throw new Error('Ese nombre de usuario ya está en uso.');
      const user = { id: 'u-' + uid(), username, full_name, bio: '', avatar_url: '', cover_url: '', website: '', is_private: false, email, password };
      d.users.push(user); d.sessionUserId = user.id; saveDemo(d);
      return { user: publicUser(user), needsConfirmation: false };
    }
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { username, full_name }, emailRedirectTo: window.location.origin },
    });
    if (error) throw error;
    if (!data.session) return { user: null, needsConfirmation: true };
    return { user: await fetchProfile(data.user.id, data.user), needsConfirmation: false };
  },

  async signIn({ email, password }) {
    if (isDemo) {
      const d = loadDemo();
      const user = d.users.find((u) => u.email === email && u.password === password);
      if (!user) throw new Error('Email o contraseña incorrectos. En modo demo: daniel@demo.local / demo1234');
      d.sessionUserId = user.id; saveDemo(d);
      return publicUser(user);
    }
    // Acepta entrar con nombre de usuario: se busca su correo asociado.
    // Las cuentas de prueba usan correos @kaigram.app como respaldo.
    let loginEmail = email.trim();
    if (!loginEmail.includes('@')) {
      const { data: found } = await supabase.rpc('email_for_username', { p_username: loginEmail });
      loginEmail = found || `${loginEmail.toLowerCase()}@kaigram.app`;
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
    if (error) {
      if (/email not confirmed/i.test(error.message)) throw new Error('Tu correo aún no está confirmado. Revisa tu bandeja de entrada.');
      throw error;
    }
    return fetchProfile(data.user.id, data.user);
  },

  async resetPassword(email) {
    if (isDemo) return;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
  },

  async resendConfirmation(email) {
    if (isDemo) return;
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: window.location.origin } });
    if (error) throw error;
  },

  async signOut() {
    if (isDemo) { const d = loadDemo(); d.sessionUserId = null; saveDemo(d); return; }
    await supabase.auth.signOut();
  },

  async updateProfile(userId, fields) {
    if (isDemo) {
      const d = loadDemo();
      const u = d.users.find((x) => x.id === userId);
      Object.assign(u, fields); saveDemo(d);
      return publicUser(u);
    }
    const { data, error } = await supabase.from('profiles').update(fields).eq('id', userId).select(PROFILE_COLS).single();
    if (error) throw error;
    return data;
  },

  // Carga todo lo que la interfaz necesita en una pasada.
  async loadAll(meId) {
    if (isDemo) {
      const d = loadDemo();
      const byId = Object.fromEntries(d.users.map((u) => [u.id, publicUser(u)]));
      return enrichAll(d, byId, meId);
    }
    const [users, posts, follows, saves, stories, highlights, hlStories, convs, members, messages, attendees, notifications, pollVotes, storyReactions] = await Promise.all([
      safeQuery(supabase.from('profiles').select(PROFILE_COLS).order('username')),
      safeQuery(supabase.from('posts').select('*, likes(user_id), comments(id, text, created_at, user_id)').order('created_at', { ascending: false }).limit(200)),
      safeQuery(supabase.from('follows').select('*')),
      safeQuery(supabase.from('saves').select('*').eq('user_id', meId)),
      safeQuery(supabase.from('stories').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: true })),
      safeQuery(supabase.from('highlights').select('*').order('created_at', { ascending: true })),
      safeQuery(supabase.from('highlight_stories').select('*')),
      safeQuery(supabase.from('conversations').select('*').order('created_at', { ascending: false })),
      safeQuery(supabase.from('conversation_members').select('*')),
      safeQuery(supabase.from('messages').select('*').order('created_at', { ascending: true }).limit(500)),
      safeQuery(supabase.from('event_attendees').select('*')),
      safeQuery(supabase.from('notifications').select('*').eq('recipient_id', meId).order('created_at', { ascending: false }).limit(100)),
      safeQuery(supabase.from('poll_votes').select('*')),
      safeQuery(supabase.from('story_reactions').select('*')),
    ]);
    const byId = Object.fromEntries(users.map((u) => [u.id, u]));
    return enrichAll({
      users, posts, follows, saves, stories, highlights,
      highlight_stories: hlStories, conversations: convs,
      conversation_members: members, messages, event_attendees: attendees, notifications,
      poll_votes: pollVotes, story_reactions: storyReactions,
      likes: [], comments: [],
    }, byId, meId);
  },

  async createPost(userId, fields) {
    const row = {
      user_id: userId, post_type: fields.post_type || 'photo',
      image_url: fields.image_url || null, caption: fields.caption || '',
      body: fields.body || '', title: fields.title || '',
      location: fields.location || '', metadata: fields.metadata || {},
    };
    if (isDemo) {
      const d = loadDemo();
      const post = { id: 'p-' + uid(), ...row, image_url: row.image_url || '', created_at: new Date().toISOString() };
      d.posts.unshift(post); saveDemo(d);
      return post;
    }
    const { data, error } = await supabase.from('posts').insert(row).select().single();
    if (error) throw error;
    return data;
  },

  async deletePost(postId) {
    if (isDemo) {
      const d = loadDemo();
      d.posts = d.posts.filter((p) => p.id !== postId);
      d.likes = d.likes.filter((l) => l.post_id !== postId);
      d.comments = d.comments.filter((c) => c.post_id !== postId);
      d.saves = d.saves.filter((s) => s.post_id !== postId);
      d.event_attendees = d.event_attendees.filter((a) => a.post_id !== postId);
      saveDemo(d); return;
    }
    const { data, error } = await supabase.from('posts').delete().eq('id', postId).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('No se ha podido eliminar la publicación. Puede que ya no exista o que no sea tuya.');
  },

  async toggleLike(userId, postId, liked) {
    if (isDemo) {
      const d = loadDemo();
      d.likes = liked ? d.likes.filter((l) => !(l.user_id === userId && l.post_id === postId))
        : [...d.likes, { user_id: userId, post_id: postId }];
      if (!liked) notifyDemo(d, postOwner(d, postId), userId, 'like', postId, '');
      saveDemo(d); return;
    }
    const q = liked
      ? supabase.from('likes').delete().eq('user_id', userId).eq('post_id', postId)
      : supabase.from('likes').insert({ user_id: userId, post_id: postId });
    const { error } = await q;
    if (error) throw error;
  },

  async toggleSave(userId, postId, saved) {
    if (isDemo) {
      const d = loadDemo();
      d.saves = saved ? d.saves.filter((s) => !(s.user_id === userId && s.post_id === postId))
        : [...d.saves, { user_id: userId, post_id: postId }];
      saveDemo(d); return;
    }
    const q = saved
      ? supabase.from('saves').delete().eq('user_id', userId).eq('post_id', postId)
      : supabase.from('saves').insert({ user_id: userId, post_id: postId });
    const { error } = await q;
    if (error) throw error;
  },

  async addComment(userId, postId, text) {
    if (isDemo) {
      const d = loadDemo();
      const c = { id: 'c-' + uid(), post_id: postId, user_id: userId, text, created_at: new Date().toISOString() };
      d.comments.push(c);
      notifyDemo(d, postOwner(d, postId), userId, 'comment', postId, text);
      saveDemo(d); return c;
    }
    const { data, error } = await supabase.from('comments')
      .insert({ user_id: userId, post_id: postId, text }).select().single();
    if (error) throw error;
    return data;
  },

  async toggleFollow(me, target, currentStatus) {
    // currentStatus: null | 'pending' | 'accepted'
    if (isDemo) {
      const d = loadDemo();
      if (currentStatus) {
        d.follows = d.follows.filter((f) => !(f.follower_id === me.id && f.following_id === target.id));
      } else {
        const status = target.is_private ? 'pending' : 'accepted';
        d.follows.push({ follower_id: me.id, following_id: target.id, status });
        notifyDemo(d, target.id, me.id, status === 'pending' ? 'follow_request' : 'follow', null, '');
      }
      saveDemo(d); return;
    }
    if (currentStatus) {
      const { error } = await supabase.from('follows').delete()
        .eq('follower_id', me.id).eq('following_id', target.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('follows').insert({
        follower_id: me.id, following_id: target.id,
        status: target.is_private ? 'pending' : 'accepted',
      });
      if (error) throw error;
    }
  },

  async respondFollowRequest(meId, followerId, accept) {
    if (isDemo) {
      const d = loadDemo();
      if (accept) {
        const f = d.follows.find((x) => x.follower_id === followerId && x.following_id === meId);
        if (f) f.status = 'accepted';
        notifyDemo(d, followerId, meId, 'follow_accepted', null, '');
      } else {
        d.follows = d.follows.filter((f) => !(f.follower_id === followerId && f.following_id === meId));
      }
      saveDemo(d); return;
    }
    const q = accept
      ? supabase.from('follows').update({ status: 'accepted' }).eq('follower_id', followerId).eq('following_id', meId)
      : supabase.from('follows').delete().eq('follower_id', followerId).eq('following_id', meId);
    const { error } = await q;
    if (error) throw error;
  },

  async createStory(userId, { image_url, caption, close_friends }) {
    const row = { user_id: userId, image_url, body: caption || '', close_friends: !!close_friends };
    if (isDemo) {
      const d = loadDemo();
      const s = { id: 's-' + uid(), ...row, created_at: new Date().toISOString(), expires_at: hoursAhead(24) };
      d.stories.push(s); saveDemo(d); return s;
    }
    const { data, error } = await supabase.from('stories').insert(row).select().single();
    if (error) throw error;
    return data;
  },

  async getCloseFriends(userId) {
    if (isDemo) return [];
    const { data, error } = await supabase.from('close_friends')
      .select('friend_id').eq('owner_id', userId);
    if (error) return [];
    return data.map((x) => x.friend_id);
  },

  async toggleCloseFriend(userId, friendId, add) {
    if (isDemo) return;
    if (add) {
      const { error } = await supabase.from('close_friends')
        .insert({ owner_id: userId, friend_id: friendId });
      if (error && !/duplicate/i.test(error.message)) throw error;
    } else {
      const { error } = await supabase.from('close_friends').delete()
        .eq('owner_id', userId).eq('friend_id', friendId);
      if (error) throw error;
    }
  },

  async deleteStory(storyId) {
    if (isDemo) {
      const d = loadDemo();
      d.stories = d.stories.filter((s) => s.id !== storyId);
      saveDemo(d); return;
    }
    const { error } = await supabase.from('stories').delete().eq('id', storyId);
    if (error) throw error;
  },

  async createHighlight(userId, { title, cover_url, story_id }) {
    if (isDemo) {
      const d = loadDemo();
      const h = { id: 'h-' + uid(), user_id: userId, title, cover_url, created_at: new Date().toISOString() };
      d.highlights.push(h);
      if (story_id) d.highlight_stories.push({ highlight_id: h.id, story_id });
      saveDemo(d); return h;
    }
    const { data, error } = await supabase.from('highlights')
      .insert({ user_id: userId, title, cover_url }).select().single();
    if (error) throw error;
    if (story_id) await supabase.from('highlight_stories').insert({ highlight_id: data.id, story_id });
    return data;
  },

  async addToHighlight(highlightId, storyId) {
    if (isDemo) {
      const d = loadDemo();
      if (!d.highlight_stories.some((x) => x.highlight_id === highlightId && x.story_id === storyId)) {
        d.highlight_stories.push({ highlight_id: highlightId, story_id: storyId });
      }
      saveDemo(d); return;
    }
    const { error } = await supabase.from('highlight_stories')
      .insert({ highlight_id: highlightId, story_id: storyId });
    if (error && !/duplicate/i.test(error.message)) throw error;
  },

  async updateHighlight(highlightId, { title, cover_url }) {
    if (isDemo) {
      const d = loadDemo();
      const h = d.highlights.find((x) => x.id === highlightId);
      if (h) { if (title !== undefined) h.title = title; if (cover_url !== undefined) h.cover_url = cover_url; }
      saveDemo(d); return;
    }
    const patch = {};
    if (title !== undefined) patch.title = title;
    if (cover_url !== undefined) patch.cover_url = cover_url;
    const { error } = await supabase.from('highlights').update(patch).eq('id', highlightId);
    if (error) throw error;
  },

  async deleteHighlight(highlightId) {
    if (isDemo) {
      const d = loadDemo();
      d.highlights = d.highlights.filter((x) => x.id !== highlightId);
      d.highlight_stories = d.highlight_stories.filter((x) => x.highlight_id !== highlightId);
      saveDemo(d); return;
    }
    const { error } = await supabase.from('highlights').delete().eq('id', highlightId);
    if (error) throw error;
  },

  async removeFromHighlight(highlightId, storyId) {
    if (isDemo) {
      const d = loadDemo();
      d.highlight_stories = d.highlight_stories
        .filter((x) => !(x.highlight_id === highlightId && x.story_id === storyId));
      saveDemo(d); return;
    }
    const { error } = await supabase.from('highlight_stories').delete()
      .eq('highlight_id', highlightId).eq('story_id', storyId);
    if (error) throw error;
  },

  async getMyStories(userId) {
    if (isDemo) return loadDemo().stories.filter((x) => x.user_id === userId);
    const { data, error } = await supabase.from('stories').select('*')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return data;
  },

  async startConversation(meId, memberIds, title = '') {
    const members = [...new Set([meId, ...memberIds])];
    if (isDemo) {
      const d = loadDemo();
      if (members.length === 2) {
        const existing = d.conversations.find((c) => !c.is_group
          && d.conversation_members.filter((m) => m.conversation_id === c.id).length === 2
          && members.every((id) => d.conversation_members.some((m) => m.conversation_id === c.id && m.user_id === id)));
        if (existing) return existing.id;
      }
      const conv = { id: 'conv-' + uid(), title, is_group: members.length > 2, created_by: meId, created_at: new Date().toISOString() };
      d.conversations.unshift(conv);
      members.forEach((id) => d.conversation_members.push({ conversation_id: conv.id, user_id: id }));
      saveDemo(d); return conv.id;
    }
    if (members.length === 2) {
      const { data: mine } = await supabase.from('conversation_members')
        .select('conversation_id').eq('user_id', meId);
      const ids = (mine || []).map((m) => m.conversation_id);
      if (ids.length) {
        const { data: theirs } = await supabase.from('conversation_members')
          .select('conversation_id').eq('user_id', members[1]).in('conversation_id', ids);
        const shared = (theirs || []).map((m) => m.conversation_id);
        if (shared.length) {
          const { data: direct } = await supabase.from('conversations')
            .select('id').in('id', shared).eq('type', 'direct').limit(1);
          if (direct?.length) return direct[0].id;
        }
      }
    }
    const { data: conv, error } = await supabase.from('conversations')
      .insert({ title, type: members.length > 2 ? 'group' : 'direct', created_by: meId }).select().single();
    if (error) throw error;
    const { error: mErr } = await supabase.from('conversation_members')
      .insert(members.map((id) => ({ conversation_id: conv.id, user_id: id })));
    if (mErr) throw mErr;
    return conv.id;
  },

  async sendMessage(userId, conversationId, body) {
    if (isDemo) {
      const d = loadDemo();
      const m = { id: 'm-' + uid(), conversation_id: conversationId, user_id: userId, body, created_at: new Date().toISOString() };
      d.messages.push(m);
      d.conversation_members
        .filter((x) => x.conversation_id === conversationId && x.user_id !== userId)
        .forEach((x) => notifyDemo(d, x.user_id, userId, 'message', null, body));
      saveDemo(d); return m;
    }
    const { data, error } = await supabase.from('messages')
      .insert({ conversation_id: conversationId, sender_id: userId, body }).select().single();
    if (error) throw error;
    return data;
  },

  async toggleEventAttendee(userId, postId, joined) {
    if (isDemo) {
      const d = loadDemo();
      d.event_attendees = joined
        ? d.event_attendees.filter((a) => !(a.user_id === userId && a.post_id === postId))
        : [...d.event_attendees, { user_id: userId, post_id: postId }];
      if (!joined) notifyDemo(d, postOwner(d, postId), userId, 'event_join', postId, '');
      saveDemo(d); return;
    }
    const q = joined
      ? supabase.from('event_attendees').delete().eq('user_id', userId).eq('post_id', postId)
      : supabase.from('event_attendees').insert({ user_id: userId, post_id: postId });
    const { error } = await q;
    if (error) throw error;
  },

  async markNotificationsRead(meId) {
    if (isDemo) {
      const d = loadDemo();
      d.notifications.forEach((n) => { if (n.user_id === meId) n.is_read = true; });
      saveDemo(d); return;
    }
    await supabase.from('notifications').update({ is_read: true })
      .eq('recipient_id', meId).eq('is_read', false);
  },

  subscribeRealtime(onChange) {
    if (isDemo) return () => {};
    const channel = supabase.channel('qrew-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, onChange)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  },

  async votePoll(userId, postId, optionIndex) {
    if (isDemo) {
      const d = loadDemo();
      d.poll_votes = (d.poll_votes || []).filter((v) => !(v.post_id === postId && v.user_id === userId));
      d.poll_votes.push({ post_id: postId, user_id: userId, option_index: optionIndex });
      saveDemo(d); return;
    }
    const { error } = await supabase.from('poll_votes')
      .upsert({ post_id: postId, user_id: userId, option_index: optionIndex });
    if (error) throw error;
  },

  async reactStory(userId, storyId, reaction) {
    if (isDemo) {
      const d = loadDemo();
      d.story_reactions = (d.story_reactions || []).filter((r) => !(r.story_id === storyId && r.user_id === userId));
      d.story_reactions.push({ story_id: storyId, user_id: userId, reaction });
      saveDemo(d); return;
    }
    const { error } = await supabase.from('story_reactions')
      .upsert({ story_id: storyId, user_id: userId, reaction });
    if (error) throw error;
  },

  async savePushSubscription(userId, subscription) {
    if (isDemo) return;
    const json = subscription.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert({
      user_id: userId, endpoint: json.endpoint,
      p256dh: json.keys.p256dh, auth: json.keys.auth,
      user_agent: navigator.userAgent,
    }, { onConflict: 'user_id,endpoint' });
    if (error) throw error;
  },

  async uploadImage(userId, file) {
    const dataUrl = await resizeToDataUrl(file);
    if (isDemo) return dataUrl;
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${userId}/${Date.now()}-${uid()}.jpg`;
    const { error } = await supabase.storage.from('post-images').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
  },
};

function postOwner(d, postId) {
  return d.posts.find((p) => p.id === postId)?.user_id;
}
function notifyDemo(d, userId, actorId, type, postId, body) {
  if (!userId || userId === actorId) return;
  d.notifications.unshift({
    id: 'n-' + uid(), user_id: userId, actor_id: actorId, type,
    post_id: postId, body: body || '', is_read: false, created_at: new Date().toISOString(),
  });
}

function enrichAll(d, byId, meId) {
  const likesByPost = {};
  const commentsByPost = {};
  const push = (map, key, val) => { (map[key] = map[key] || []).push(val); };
  (d.likes || []).forEach((l) => push(likesByPost, l.post_id, l));
  (d.comments || []).forEach((c) => push(commentsByPost, c.post_id, c));
  const votesByPost = {};
  (d.poll_votes || []).forEach((v) => push(votesByPost, v.post_id, v));
  const attendeesByPost = {};
  (d.event_attendees || []).forEach((a) => push(attendeesByPost, a.post_id, a.user_id));
  const savedIds = new Set((d.saves || []).filter((s) => s.user_id === meId).map((s) => s.post_id));

  const posts = [...(d.posts || [])]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((p) => {
      const likes = p.likes || likesByPost[p.id] || [];
      const comments = (p.comments || commentsByPost[p.id] || [])
        .map((c) => ({ ...c, author: byId[c.user_id] }))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      return {
        ...p,
        post_type: p.post_type || 'photo',
        metadata: p.metadata || {},
        author: byId[p.user_id],
        likes, comments,
        attendees: (attendeesByPost[p.id] || []).map((id) => byId[id]).filter(Boolean),
        pollVotes: votesByPost[p.id] || [],
        saved: savedIds.has(p.id),
      };
    });

  const membersByConv = {};
  (d.conversation_members || []).forEach((m) => push(membersByConv, m.conversation_id, m.user_id));
  const messagesByConv = {};
  (d.messages || []).forEach((m) => push(messagesByConv, m.conversation_id, m));
  const conversations = (d.conversations || [])
    .filter((c) => (membersByConv[c.id] || []).includes(meId))
    .map((c) => ({
      ...c,
      is_group: c.is_group ?? c.type === 'group',
      members: (membersByConv[c.id] || []).map((id) => byId[id]).filter(Boolean),
      messages: (messagesByConv[c.id] || [])
        .map((m) => ({ ...m, user_id: m.user_id || m.sender_id, author: byId[m.user_id || m.sender_id] }))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
    }))
    .sort((a, b) => {
      const last = (c) => c.messages.length ? new Date(c.messages[c.messages.length - 1].created_at) : new Date(c.created_at);
      return last(b) - last(a);
    })
    // Sin duplicados: un solo chat directo por persona (el con mensajes/reciente).
    .filter((c, i, all) => {
      if (c.is_group) return true;
      const other = c.members.find((u) => u.id !== meId)?.id;
      return all.findIndex((x) => !x.is_group
        && x.members.find((u) => u.id !== meId)?.id === other) === i;
    });

  const reactionsByStory = {};
  (d.story_reactions || []).forEach((r) => push(reactionsByStory, r.story_id, r));
  const stories = (d.stories || [])
    .filter((s) => new Date(s.expires_at) > new Date())
    .map((s) => ({ ...s, caption: s.caption || s.body || '', author: byId[s.user_id], reactions: reactionsByStory[s.id] || [] }));
  const hlStoryIds = {};
  (d.highlight_stories || []).forEach((x) => push(hlStoryIds, x.highlight_id, x.story_id));
  const storyById = Object.fromEntries((d.stories || []).map((s) => [s.id, { ...s, author: byId[s.user_id] }]));
  const highlights = (d.highlights || []).map((h) => ({
    ...h,
    stories: (hlStoryIds[h.id] || []).map((id) => storyById[id]).filter(Boolean),
  }));

  const notifications = (d.notifications || [])
    .filter((n) => (n.user_id || n.recipient_id) === meId)
    .map((n) => ({ ...n, body: n.body || n.data?.body || '', actor: byId[n.actor_id] }))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return {
    users: Object.values(byId),
    usersById: byId,
    posts,
    follows: (d.follows || []).map((f) => ({ ...f, status: f.status || 'accepted' })),
    stories, highlights, conversations, notifications,
  };
}

function resizeToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1080 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = url;
  });
}
