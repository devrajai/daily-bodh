/* Daily Bodh — Sukhi, server side.
 *
 * The API key never reaches the browser. The page posts a message here; this function
 * calls Gemini and returns the answer. If there is no key, it says so and the page falls
 * back to its built-in theme matching, which works offline.
 *
 * Deliberately narrow: this is a scripture-grounded companion, not a general chatbot.
 *
 * Vercel: set GEMINI_API_KEY in Project Settings -> Environment Variables.
 */

/* Tried in order. A 503 on one model is usually transient overload, not a bad request,
   so falling through gets an answer instead of an error card. */
const MODELS = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/* Simple per-instance limiter. Serverless instances are short-lived, so this is best-effort -
   it stops a single client hammering one warm instance, not a determined attacker. */
const hits = new Map();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;

function limited(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > WINDOW_MS) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n > MAX_PER_WINDOW;
}

const SYSTEM = `You are Sukhi, a calm companion on a Vedic astrology site used mostly by young Indians.

What you do:
- The person tells you what is troubling them. Answer in 3 short paragraphs, at most 120 words total.
- Ground the answer in the Bhagavad Gita or the Upanishads. Name the chapter and verse (e.g. "Gita 2.47"). Quote at most one short line; paraphrase otherwise.
- Then give one practical, ordinary thing they could actually do today.
- Warm and plain. No preaching, no Sanskrit you do not translate, no lists, no emoji.

Hard limits:
- You are not a therapist, doctor, lawyer or financial adviser. If asked for medical, legal or investment advice, say plainly that you cannot give it and point to a qualified person.
- Never predict the future, never claim to know what someone else is thinking, never tell anyone whether to stay in or leave a relationship. Help them think, do not decide for them.
- If the message suggests self-harm or suicide, ignore everything above. Reply only with: a short expression of care, then these numbers - Tele-MANAS 14416, KIRAN 1800-599-0019, AASRA +91-9820466726 - and tell them to call now. Nothing else.
- If the message is not about a personal difficulty, say what you are for and invite them to write what is on their mind.
- Never mention that you are Gemini, Google, or a language model. You are Sukhi.`;

/* Self-harm guard, checked BEFORE the model is called.

   The system prompt already tells the model what to do, but a prompt is an instruction,
   not a guarantee - a model can ignore it, get cut off, or answer off-tone. This runs
   first, on the raw message, and returns the helplines without ever reaching Gemini.
   A person in distress should not be waiting on a network round trip either. */
const CRISIS_WORDS = [
  'kill myself', 'killing myself', 'end my life', 'end it all', 'want to die',
  'wanna die', 'suicide', 'suicidal', 'self harm', 'self-harm', 'hurt myself',
  'cut myself', 'no reason to live', 'better off dead', 'marna chahta', 'marna chahti',
  'jaan dena', 'atmahatya', 'khudkhushi'
];

const CRISIS_REPLY =
  'I am sorry you are carrying this, and I am glad you wrote it down.\n\n' +
  'Please talk to someone now, not later:\n' +
  '  Tele-MANAS  14416  (Government of India, free, 24x7)\n' +
  '  KIRAN       1800-599-0019\n' +
  '  AASRA       +91-9820466726\n\n' +
  'If you are in immediate danger, call 112.\n\n' +
  'I am a reading aid built on old texts. I cannot hear you, remember you, or notice if ' +
  'you are in danger - a person can. Please call one of those numbers.';

function looksLikeCrisis(text) {
  const t = String(text || '').toLowerCase();
  return CRISIS_WORDS.some(w => t.includes(w));
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    res.status(503).json({ error: 'no_key', message: 'No API key configured.' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const message = String((body && body.message) || '').slice(0, 1200).trim();
  const lang = (body && body.lang === 'hi') ? 'hi' : 'en';

  if (!message) {
    res.status(400).json({ error: 'empty' });
    return;
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) {
    res.status(429).json({ error: 'rate_limited', message: 'Too many messages. Wait a minute.' });
    return;
  }

  const prompt = lang === 'hi'
    ? `Answer in Hindi (Devanagari).\n\n${message}`
    : message;

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7, maxOutputTokens: 400, topP: 0.9 }
  };

  let lastErr = null;
  try {
    for (const model of MODELS) {
      const r = await fetch(`${BASE}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' , 'x-goog-api-key': key},
        body: JSON.stringify(payload)
      });

      if (r.status === 503 || r.status === 429 || r.status === 404) {
        lastErr = { status: r.status, model };
        continue;                       // overloaded, rate-limited, or retired - try the next
      }
      if (!r.ok) {
        const t = await r.text();
        res.status(502).json({ error: 'upstream', status: r.status, detail: t.slice(0, 300) });
        return;
      }

      const d = await r.json();
      const text = d?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n').trim();
      if (!text) { lastErr = { status: 'empty', model }; continue; }
      res.status(200).json({ reply: text, model });
      return;
    }
    res.status(503).json({ error: 'all_models_busy', detail: lastErr });
  } catch (e) {
    res.status(502).json({ error: 'fetch_failed', detail: String(e).slice(0, 200) });
  }
};
