import * as webpush from 'web-push';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://xvkmonbktqfymkcheijb.supabase.co';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TEXT = {
  like: 'le ha dado me gusta a tu publicación',
  comment: 'ha comentado tu publicación',
  follow: 'ha empezado a seguirte',
  follow_request: 'quiere seguirte',
  follow_accepted: 'ha aceptado tu solicitud',
  event_join: 'se ha apuntado a tu evento',
  message: 'te ha enviado un mensaje',
};

async function rest(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SERVICE_KEY,
      ...(SERVICE_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${SERVICE_KEY}` }),
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.status === 204 ? null : res.json();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.QREW_WEBHOOK_SECRET
    || req.headers['x-qrew-secret'] !== process.env.QREW_WEBHOOK_SECRET) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const record = req.body?.record || req.body;
  if (!record?.recipient_id) return res.status(400).json({ error: 'record' });

  webpush.setVapidDetails(
    'mailto:danielopezobrero0505@gmail.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );

  const [subs, actors] = await Promise.all([
    rest(`push_subscriptions?user_id=eq.${record.recipient_id}&select=*`),
    record.actor_id
      ? rest(`profiles?id=eq.${record.actor_id}&select=username`)
      : Promise.resolve([]),
  ]);
  const actor = actors[0]?.username || 'Alguien';
  const payload = JSON.stringify({
    title: 'Qrew',
    body: `${actor} ${TEXT[record.type] || 'ha interactuado contigo'}`,
    url: record.type === 'message' && record.conversation_id ? `/#/messages/${record.conversation_id}` : '/#/notifications',
    icon: '/icon-192.png',
    badge: '/favicon.svg',
  });

  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        payload,
      );
      sent += 1;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        await rest(`push_subscriptions?id=eq.${sub.id}`, { method: 'DELETE' }).catch(() => {});
      }
    }
  }
  return res.status(200).json({ sent, subscriptions: subs.length });
}
