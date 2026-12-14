// Capa de datos de KaiGram.
// - Si hay VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY, usa Supabase de verdad.
// - Si no, funciona en modo demo con datos de ejemplo en localStorage.
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isDemo = !SUPABASE_URL || !SUPABASE_ANON_KEY;
export const supabase = isDemo ? null : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* ------------------------------------------------------------------ */
/* Modo demo (localStorage)                                            */
/* ------------------------------------------------------------------ */
const LS_KEY = 'kaigram-demo-v1';

function seed() {
  const users = [
    { id: 'u-daniel', username: 'daniel', full_name: 'Daniel López', bio: 'Ingeniería Informática UPV · Alcoy 🎾', avatar_url: '', email: 'daniel@demo.local', password: 'demo1234' },
    { id: 'u-corina', username: 'corina', full_name: 'Corina', bio: 'Alcoy · cocina y buena compañía 🍝', avatar_url: '', email: 'corina@demo.local', password: 'demo1234' },
    { id: 'u-antonio', username: 'antonio', full_name: 'Antonio', bio: 'Mula, Murcia. Amigos de toda la vida.', avatar_url: '', email: 'antonio@demo.local', password: 'demo1234' },
    { id: 'u-gines', username: 'gines', full_name: 'Ginés', bio: 'Cine, cine y más cine 🎬', avatar_url: '', email: 'gines@demo.local', password: 'demo1234' },
    { id: 'u-cristobal', username: 'cristobal', full_name: 'Cristóbal', bio: 'Letterboxd es mi red social favorita (hasta ahora).', avatar_url: '', email: 'cristobal@demo.local', password: 'demo1234' },
    { id: 'u-kai', username: 'kai', full_name: 'Kai', bio: 'Tu asistente, con kimono azul 👘', avatar_url: '', email: 'kai@demo.local', password: 'demo1234' },
  ];
  const now = Date.now();
  const posts = [
    { id: 'p1', user_id: 'u-corina', image_url: 'https://picsum.photos/seed/kaigram-pasta/900/900', caption: 'Carbonara de la buena, con pecorino y yema 🍝', created_at: new Date(now - 2 * 3600e3).toISOString() },
    { id: 'p2', user_id: 'u-daniel', image_url: 'https://picsum.photos/seed/kaigram-tenis/900/900', caption: 'Tenis por la mañana antes de estudiar 🎾', created_at: new Date(now - 5 * 3600e3).toISOString() },
    { id: 'p3', user_id: 'u-gines', image_url: 'https://picsum.photos/seed/kaigram-cine/900/900', caption: 'Sesión de cine de domingo. Obra maestra.', created_at: new Date(now - 26 * 3600e3).toISOString() },
    { id: 'p4', user_id: 'u-kai', image_url: 'https://picsum.photos/seed/kaigram-japon/900/900', caption: 'Algún día, Japón. De momento, el kimono ya lo tengo.', created_at: new Date(now - 50 * 3600e3).toISOString() },
    { id: 'p5', user_id: 'u-antonio', image_url: 'https://picsum.photos/seed/kaigram-mula/900/900', caption: 'Atardecer en Mula, como en casa en ningún sitio.', created_at: new Date(now - 74 * 3600e3).toISOString() },
    { id: 'p6', user_id: 'u-cristobal', image_url: 'https://picsum.photos/seed/kaigram-film/900/900', caption: '3,5 estrellas. Curiosa, divertida y con fondo.', created_at: new Date(now - 100 * 3600e3).toISOString() },
  ];
  return {
    users,
    posts,
    likes: [
      { user_id: 'u-daniel', post_id: 'p1' }, { user_id: 'u-kai', post_id: 'p1' },
      { user_id: 'u-corina', post_id: 'p2' }, { user_id: 'u-antonio', post_id: 'p2' },
      { user_id: 'u-daniel', post_id: 'p4' },
    ],
    comments: [
      { id: 'c1', post_id: 'p1', user_id: 'u-daniel', text: 'Esa carbonara estaba increíble 😍', created_at: new Date(now - 3600e3).toISOString() },
      { id: 'c2', post_id: 'p2', user_id: 'u-corina', text: '¡A por el parcial de Redes!', created_at: new Date(now - 4 * 3600e3).toISOString() },
    ],
    follows: [
      { follower_id: 'u-daniel', following_id: 'u-corina' },
      { follower_id: 'u-daniel', following_id: 'u-kai' },
      { follower_id: 'u-corina', following_id: 'u-daniel' },
      { follower_id: 'u-antonio', following_id: 'u-daniel' },
      { follower_id: 'u-gines', following_id: 'u-daniel' },
    ],
    sessionUserId: null,
  };
}

function loadDemo() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* datos corruptos: se regenera la semilla */ }
  const data = seed();
  saveDemo(data);
  return data;
}
function saveDemo(data) {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const publicUser = (u) => u && ({ id: u.id, username: u.username, full_name: u.full_name, bio: u.bio, avatar_url: u.avatar_url });

/* ------------------------------------------------------------------ */
/* API unificada                                                       */
/* ------------------------------------------------------------------ */
export const api = {
  async currentUser() {
    if (isDemo) {
      const d = loadDemo();
      return publicUser(d.users.find((u) => u.id === d.sessionUserId));
    }
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return fetchProfile(data.user.id, data.user);
  },

  async signUp({ email, password, username, full_name }) {
    if (isDemo) {
      const d = loadDemo();
      if (d.users.some((u) => u.email === email)) throw new Error('Ese email ya está registrado.');
      if (d.users.some((u) => u.username === username)) throw new Error('Ese nombre de usuario ya está en uso.');
      const user = { id: 'u-' + uid(), username, full_name, bio: '', avatar_url: '', email, password };
      d.users.push(user);
      d.sessionUserId = user.id;
      saveDemo(d);
      return publicUser(user);
    }
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { username, full_name } },
    });
    if (error) throw error;
    if (!data.session) throw new Error('Cuenta creada. Revisa tu email para confirmarla y luego inicia sesión.');
    return fetchProfile(data.user.id, data.user);
  },

  async signIn({ email, password }) {
    if (isDemo) {
      const d = loadDemo();
      const user = d.users.find((u) => u.email === email && u.password === password);
      if (!user) throw new Error('Email o contraseña incorrectos. En modo demo puedes usar daniel@demo.local / demo1234');
      d.sessionUserId = user.id;
      saveDemo(d);
      return publicUser(user);
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return fetchProfile(data.user.id, data.user);
  },

  async signOut() {
    if (isDemo) {
      const d = loadDemo();
      d.sessionUserId = null;
      saveDemo(d);
      return;
    }
    await supabase.auth.signOut();
  },

  async updateProfile(userId, fields) {
    if (isDemo) {
      const d = loadDemo();
      const u = d.users.find((x) => x.id === userId);
      Object.assign(u, fields);
      saveDemo(d);
      return publicUser(u);
    }
    const { data, error } = await supabase.from('profiles').update(fields).eq('id', userId).select().single();
    if (error) throw error;
    return data;
  },

  async listPosts() {
    if (isDemo) {
      const d = loadDemo();
      return enrich(d.posts, d);
    }
    const { data, error } = await supabase
      .from('posts')
      .select('*, author:profiles!posts_user_id_fkey(id, username, full_name, avatar_url), likes(user_id), comments(id, text, created_at, author:profiles!comments_user_id_fkey(id, username, avatar_url))')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(normalizePost);
  },

  async createPost(userId, { image_url, caption }) {
    if (isDemo) {
      const d = loadDemo();
      const post = { id: 'p-' + uid(), user_id: userId, image_url, caption, created_at: new Date().toISOString() };
      d.posts.unshift(post);
      saveDemo(d);
      return enrich([post], d)[0];
    }
    const { data, error } = await supabase.from('posts').insert({ user_id: userId, image_url, caption }).select().single();
    if (error) throw error;
    return data;
  },

  async deletePost(postId) {
    if (isDemo) {
      const d = loadDemo();
      d.posts = d.posts.filter((p) => p.id !== postId);
      d.likes = d.likes.filter((l) => l.post_id !== postId);
      d.comments = d.comments.filter((c) => c.post_id !== postId);
      saveDemo(d);
      return;
    }
    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (error) throw error;
  },

  async toggleLike(userId, postId, liked) {
    if (isDemo) {
      const d = loadDemo();
      d.likes = liked
        ? d.likes.filter((l) => !(l.user_id === userId && l.post_id === postId))
        : [...d.likes, { user_id: userId, post_id: postId }];
      saveDemo(d);
      return;
    }
    const q = liked
      ? supabase.from('likes').delete().eq('user_id', userId).eq('post_id', postId)
      : supabase.from('likes').insert({ user_id: userId, post_id: postId });
    const { error } = await q;
    if (error) throw error;
  },

  async addComment(userId, postId, text) {
    if (isDemo) {
      const d = loadDemo();
      const c = { id: 'c-' + uid(), post_id: postId, user_id: userId, text, created_at: new Date().toISOString() };
      d.comments.push(c);
      saveDemo(d);
      return { ...c, author: publicUser(d.users.find((u) => u.id === userId)) };
    }
    const { data, error } = await supabase
      .from('comments')
      .insert({ user_id: userId, post_id: postId, text })
      .select('id, text, created_at, author:profiles!comments_user_id_fkey(id, username, avatar_url)')
      .single();
    if (error) throw error;
    return data;
  },

  async listUsers(search = '') {
    if (isDemo) {
      const d = loadDemo();
      const q = search.trim().toLowerCase();
      return d.users
        .filter((u) => !q || u.username.toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q))
        .map(publicUser);
    }
    let query = supabase.from('profiles').select('*').order('username');
    if (search.trim()) query = query.or(`username.ilike.%${search.trim()}%,full_name.ilike.%${search.trim()}%`);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async getProfile(username) {
    if (isDemo) {
      const d = loadDemo();
      return publicUser(d.users.find((u) => u.username === username));
    }
    const { data, error } = await supabase.from('profiles').select('*').eq('username', username).maybeSingle();
    if (error) throw error;
    return data;
  },

  async followsData() {
    if (isDemo) return loadDemo().follows;
    const { data, error } = await supabase.from('follows').select('*');
    if (error) throw error;
    return data;
  },

  async toggleFollow(followerId, followingId, following) {
    if (isDemo) {
      const d = loadDemo();
      d.follows = following
        ? d.follows.filter((f) => !(f.follower_id === followerId && f.following_id === followingId))
        : [...d.follows, { follower_id: followerId, following_id: followingId }];
      saveDemo(d);
      return;
    }
    const q = following
      ? supabase.from('follows').delete().eq('follower_id', followerId).eq('following_id', followingId)
      : supabase.from('follows').insert({ follower_id: followerId, following_id: followingId });
    const { error } = await q;
    if (error) throw error;
  },

  // Sube una imagen y devuelve su URL pública (o un dataURL en modo demo).
  async uploadImage(userId, file) {
    const dataUrl = await resizeToDataUrl(file);
    if (isDemo) return dataUrl;
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${userId}/${Date.now()}.jpg`;
    const { error } = await supabase.storage.from('post-images').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
  },
};

function enrich(posts, d) {
  return [...posts]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((p) => ({
      ...p,
      author: publicUser(d.users.find((u) => u.id === p.user_id)),
      likes: d.likes.filter((l) => l.post_id === p.id),
      comments: d.comments
        .filter((c) => c.post_id === p.id)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .map((c) => ({ ...c, author: publicUser(d.users.find((u) => u.id === c.user_id)) })),
    }));
}

function normalizePost(p) {
  return {
    ...p,
    comments: [...(p.comments || [])].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
  };
}

async function fetchProfile(id, authUser) {
  const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (data) return data;
  // Respaldo por si el trigger aún no ha creado el perfil.
  const meta = authUser?.user_metadata || {};
  const fallback = {
    id,
    username: meta.username || ('user_' + id.slice(0, 8)),
    full_name: meta.full_name || '',
    bio: '',
    avatar_url: '',
  };
  const { data: inserted } = await supabase.from('profiles').insert(fallback).select().single();
  return inserted || fallback;
}

// Reduce la imagen a un máximo de 1080px y la devuelve como JPEG en dataURL.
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
