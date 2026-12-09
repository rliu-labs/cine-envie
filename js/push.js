// Phone notifications through the ntfy app (https://ntfy.sh): the app sends "To watch" and new
// episode alerts to a private, random channel that the user subscribes to in the ntfy app.
// The message (a title name) is not encrypted: the ntfy.sh service can read it, and anyone who
// knows the channel name could too. That is why the name is long and random.
const RELAY = 'https://ntfy.sh';

export const newTopic = () => `cine-alert-${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('')}`;
export const validTopic = (s) => /^cine-alert-[a-z0-9]{12,40}$/.test(s || '');
export const topicUrl = (topic, relay = RELAY) => `${relay}/${topic}`;

// JSON publishing (POST to the relay root, no custom header, so no CORS preflight).
export function payload(topic, { title, message, click, tags = [] }) {
  return JSON.stringify({ topic, title: String(title).slice(0, 120), message: String(message).slice(0, 1000), tags, ...(/^https:\/\//.test(click || '') ? { click } : {}) });
}
export async function notify(topic, msg, relay = RELAY) {
  if (!validTopic(topic)) return false;
  const r = await fetch(`${relay}/`, { method: 'POST', body: payload(topic, msg) });
  if (!r.ok) throw new Error(`Relay ${r.status}`);
  return true;
}
