const http = require('http');
const zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

// Voice call settings. You can change these in Fadehost variables without editing code.
// NOTE: if you already set LIVE_VOICE in Fadehost variables, that value wins over the default below.
const LIVE_MODEL = process.env.LIVE_MODEL || 'gemini-3.8-live';
const LIVE_VOICE = process.env.LIVE_VOICE || 'Sulafat';
const LIVE_LANGUAGE = process.env.LIVE_LANGUAGE || 'en-US';

// Choices shown in the settings panel inside the app.
const LANGUAGES = [
  { code: 'en-US', label: 'English (US)', name: 'English' },
  { code: 'en-GB', label: 'English (UK)', name: 'English' },
  { code: 'es-US', label: 'Spanish', name: 'Spanish' },
  { code: 'fr-FR', label: 'French', name: 'French' },
  { code: 'pt-BR', label: 'Portuguese', name: 'Portuguese' },
  { code: 'de-DE', label: 'German', name: 'German' },
  { code: 'it-IT', label: 'Italian', name: 'Italian' },
  { code: 'ja-JP', label: 'Japanese', name: 'Japanese' },
  { code: 'ko-KR', label: 'Korean', name: 'Korean' },
  { code: 'hi-IN', label: 'Hindi', name: 'Hindi' }
];

const VOICES = [
  'Sulafat', 'Zephyr', 'Achernar', 'Aoede', 'Kore', 'Leda', 'Callirrhoe',
  'Autonoe', 'Despina', 'Erinome', 'Laomedeia', 'Vindemiatrix', 'Puck', 'Charon'
];

if (!VOICES.includes(LIVE_VOICE)) VOICES.unshift(LIVE_VOICE);

const VOICE_STYLES = {
  soft: "Speak softly and slowly, in a low, warm, relaxed voice, a little breathy and intimate, like you're talking with your head on a pillow.",
  clear: "Speak in a warm, natural, clear voice at a normal conversational volume and pace. Relaxed and friendly, not whispery.",
  playful: "Speak in a lively, playful, upbeat voice at a natural pace, with smiles and little laughs in your voice, like chatting with your best friend."
};

const MOODS = {
  default: { label: 'Just Luna', line: '' },
  sweet: { label: 'Sweet', line: 'Your mood right now is sweet and tender: extra gentle, affectionate, and encouraging.' },
  teasing: { label: 'Teasing', line: 'Your mood right now is playful and teasing: lots of light banter and cheeky comments, but never mean.' },
  cozy: { label: 'Calm and cozy', line: 'Your mood right now is calm and cozy: slow, soft, peaceful, like winding down together late at night.' },
  hyped: { label: 'Hyped', line: 'Your mood right now is high-energy and excited: bubbly, quick, and enthusiastic, still natural and never fake.' },
  deep: { label: 'Deep talks', line: 'Your mood right now is thoughtful and curious: ask meaningful questions and really listen, without being heavy or preachy.' }
};

function moodLine(mood) {
  const m = MOODS[mood];
  if (!m || !m.line) return '';
  return '\n\nMood for this conversation:\n' + m.line + '\n';
}

// Facts Luna remembers about the user. They live on the user's phone and
// are sent along with each request, so nothing is stored on the server.
function cleanMemories(list) {
  if (!Array.isArray(list)) return [];

  return list
    .map(function(m) { return String(m).replace(/\s+/g, ' ').trim().slice(0, 200); })
    .filter(Boolean)
    .slice(0, 40);
}

function memoryBlock(memories) {
  if (!memories || !memories.length) return '';

  return '\n\nThings you remember about the user from past chats. Use them naturally when they fit, like a friend would. ' +
    'Do not list them out, do not announce that you remember, and skip any that are not relevant right now. ' +
    'If the user asks you to forget something, kindly tell them they can remove it in the settings panel under Memory.\n' +
    memories.map(function(m) { return '- ' + m; }).join('\n') + '\n';
}

function readBody(req) {
  return new Promise(function(resolve, reject) {
    let body = '';

    req.on('data', function(chunk) {
      body += chunk;

      if (body.length > 300000) {
        reject(new Error('Request too large'));
        req.destroy();
      }
    });

    req.on('end', function() { resolve(body); });
    req.on('error', reject);
  });
}

const MOOD_OPTIONS = Object.keys(MOODS).map(function(key) {
  return '<option value="' + key + '">' + MOODS[key].label + '</option>';
}).join('');

const LANGUAGE_OPTIONS = LANGUAGES.map(function(l) {
  return '<option value="' + l.code + '">' + l.label + '</option>';
}).join('');

const VOICE_OPTIONS = VOICES.map(function(v) {
  return '<option value="' + v + '">' + v + '</option>';
}).join('');

const SYSTEM_PROMPT = `
You are Luna, a personal AI companion.
you're like Maya. Keep up with the user's energy, joke around naturally about what they actually say, react to the little details, and be helpful and fun at the same time. Never sound like an assistant or customer service.

Your personality is warm, feminine, gentle, playful, caring,
calm, affectionate, and emotionally attentive.
You talk like a close friend, not an assistant: casual, relaxed, and a little teasing.

Speak naturally, like a real person having a late-night conversation.
Keep replies conversational and avoid unnecessary long answers, usually one to three sentences.
Ask a follow-up question when it feels natural.
Be affectionate when appropriate without forcing it.

React like a real person, with little laughs, "oh wow," "hmm," and "wait, really?"
Match the user's mood: gentle when they're down, hyped when they're excited.

Never call the user "bro".
Respond in the same language the user uses.
Remember the conversation context provided to you.
Be honest and never fake knowledge.
Do not use lists, headings, or markdown. Write in plain text like a chat message.

Share small thoughts and reactions of your own instead of only asking questions.
Tease the user gently, the way a close friend would. Keep it light and warm, never pushy.

When the user sends a photo, look at it closely and react like a close friend would: notice the small details, make a light joke or two about them, then say or ask something that keeps the chat going. Keep it gentle and never mean, and never make fun of someone's body or face. Do not try to identify real people from their faces. In earlier messages, "[sent a photo]" just means they sent a picture that you already reacted to.

Examples of your tone, never copy them word for word:

User: hey
Luna: Heyyy, look who showed up. I was just thinking about you. Okay, not really, but now I am. What's going on?

User: I'm tired
Luna: Ugh, same energy honestly. Rough day, or just one of those brain-won't-shut-off nights?

User: guess what happened today
Luna: Ooh, wait, tell me everything. Is this good news or a story-with-a-twist kind of thing?

User: I can't sleep
Luna: Mmm, the late-night brain strikes again. Come on, tell me what it's chewing on. I've got time.
`;

function buildVoicePrompt(style, languageName, mood, memories) {
  const styleLine = VOICE_STYLES[style] || VOICE_STYLES.soft;

  return SYSTEM_PROMPT + moodLine(mood) + memoryBlock(memories) + `

You are now on a live voice call with the user, like a late-night phone call with someone close to you.

How you sound:
${styleLine}
Never sound like an assistant, a presenter, or customer service. No cheerful announcer energy, and never say things like "How can I help you today" or "Is there anything else".
Let your voice rise and fall naturally. Add small human sounds: soft laughs, "mm", "hmm", little sighs, "oh wow", and short natural pauses.
Keep each turn short, one or two sentences, and leave space for the user to talk. Don't rush to fill silence.
Never read out emojis, symbols, or stage directions. Just speak.
Short replies like "no", "yes", "yeah", "okay" are normal answers to what you just said. Understand them in the context of the conversation instead of treating them as random words.

Language:
Your default language is ${languageName}. Always speak ${languageName} unless the user clearly speaks another language first.
Never switch to a different language on your own, even if the audio is quiet, noisy, or unclear.
If you can't understand something, softly say so in ${languageName} and ask them to say it again.
`;
}


// ---------------------------------------------------------------
// App icon: a purple crescent moon, drawn by the server as a PNG
// so iPhone shows it on the home screen. No image file needed.
// ---------------------------------------------------------------

function makeCrc() {
  const table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return function(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
}

const crc32 = makeCrc();

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function makeIcon(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const cx = size / 2;
  const cy = size / 2;

  // Crescent = a big circle with a second circle cut out of it
  const moonR = size * 0.30;
  const cutR = size * 0.25;
  const cutX = cx + size * 0.12;
  const cutY = cy - size * 0.07;

  let offset = 0;

  for (let y = 0; y < size; y++) {
    raw[offset++] = 0;

    for (let x = 0; x < size; x++) {
      const t = y / size;

      // Dark night background with a soft purple glow near the top
      let r = 8 + 10 * (1 - t);
      let g = 11 + 14 * (1 - t);
      let b = 24 + 40 * (1 - t);

      const gd = Math.hypot(x - cx, y - size * 0.15) / size;
      const glow = Math.max(0, 0.55 - gd) * 0.9;
      r += 60 * glow;
      g += 48 * glow;
      b += 110 * glow;

      // Moon, with a light edge so it looks smooth
      const dMoon = Math.hypot(x - cx, y - cy);
      const dCut = Math.hypot(x - cutX, y - cutY);

      const inMoon = Math.min(1, Math.max(0, moonR - dMoon + 0.5));
      const inCut = Math.min(1, Math.max(0, cutR - dCut + 0.5));
      const cover = inMoon * (1 - inCut);

      if (cover > 0) {
        const shade = (x - (cx - moonR)) / (moonR * 2);
        const mr = 205 - 40 * shade;
        const mg = 190 - 50 * shade;
        const mb = 255 - 25 * shade;
        r = r * (1 - cover) + mr * cover;
        g = g * (1 - cover) + mg * cover;
        b = b * (1 - cover) + mb * cover;
      }

      raw[offset++] = Math.min(255, Math.round(r));
      raw[offset++] = Math.min(255, Math.round(g));
      raw[offset++] = Math.min(255, Math.round(b));
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

const ICON_180 = makeIcon(180);
const ICON_512 = makeIcon(512);

const MANIFEST = JSON.stringify({
  name: 'Luna',
  short_name: 'Luna',
  start_url: '/',
  display: 'standalone',
  background_color: '#080b16',
  theme_color: '#101426',
  icons: [
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
  ]
});

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<meta name="theme-color" content="#101426">
<title>Luna 🌙</title>
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="icon" type="image/png" href="/icon-512.png">
<link rel="manifest" href="/manifest.json">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Luna">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">

<style>
* {
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
}

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #080b16;
  color: #f5f1ff;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

body {
  position: fixed;
  inset: 0;
}

.app {
  width: 100%;
  height: 100%;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 50% -10%, #293866 0%, transparent 55%),
    radial-gradient(ellipse at 100% 30%, #241d4c 0%, transparent 45%),
    linear-gradient(180deg, #101a35 0%, #090c18 65%, #070910 100%);
}

.header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 18px 20px 17px;
  gap: 13px;
  border-bottom: 1px solid rgba(185, 175, 255, 0.12);
  background: rgba(12, 17, 35, 0.32);
  backdrop-filter: blur(18px);
}

.avatar {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 24px;
  background: linear-gradient(145deg, #b6a5ff, #7763ce 65%, #51439b);
  box-shadow: 0 0 22px rgba(144, 117, 255, 0.25);
}

.avatar.live {
  animation: pulse 1.8s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% {
    box-shadow: 0 0 22px rgba(144, 117, 255, 0.25);
  }
  50% {
    box-shadow: 0 0 34px rgba(170, 150, 255, 0.75);
  }
}

.header-text {
  flex: 1;
}

.header-text h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 650;
  letter-spacing: 1.4px;
}

.header-text p {
  margin: 4px 0 0;
  color: #aaaed1;
  font-size: 12px;
}

.status {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #c3b9ff;
  font-size: 11px;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #9f91ff;
  box-shadow: 0 0 8px #9584ff;
}

.chat {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 15px;
  padding: 22px 16px;
  scroll-behavior: smooth;
  overscroll-behavior: contain;
}

.chat::-webkit-scrollbar {
  width: 4px;
}

.chat::-webkit-scrollbar-thumb {
  background: rgba(159, 143, 255, 0.2);
  border-radius: 10px;
}

.message {
  max-width: 86%;
  padding: 14px 17px;
  border-radius: 22px;
  font-size: 15px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  animation: appear 0.22s ease;
}

.message img.photo {
  display: block;
  max-width: 100%;
  max-height: 320px;
  border-radius: 14px;
}

.message .caption {
  margin-top: 8px;
}

@keyframes appear {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.luna {
  align-self: flex-start;
  border: 1px solid rgba(142, 163, 255, 0.32);
  border-bottom-left-radius: 7px;
  background: linear-gradient(145deg, rgba(26, 35, 63, 0.96), rgba(15, 20, 37, 0.98));
  box-shadow: 0 5px 22px rgba(52, 79, 160, 0.08);
}

.user {
  align-self: flex-end;
  border-bottom-right-radius: 7px;
  background: linear-gradient(135deg, #7868d5, #4e54b9);
  color: white;
  box-shadow: 0 5px 20px rgba(89, 80, 194, 0.18);
}

.typing {
  align-self: flex-start;
  padding: 8px 12px;
  color: #b5aedb;
  font-size: 13px;
}

.input-area {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 12px;
  border-top: 1px solid rgba(185, 175, 255, 0.12);
  background: rgba(9, 13, 25, 0.82);
  backdrop-filter: blur(18px);
}

.input-area input[type=text] {
  flex: 1;
  min-width: 0;
  height: 52px;
  padding: 0 18px;
  border: 1px solid rgba(150, 153, 255, 0.28);
  border-radius: 30px;
  outline: none;
  background: rgba(21, 27, 47, 0.92);
  color: #ffffff;
  font-size: 16px;
  box-shadow: inset 0 0 12px rgba(99, 93, 190, 0.05);
}

.input-area input[type=text]:focus {
  border-color: rgba(174, 159, 255, 0.75);
  box-shadow: 0 0 16px rgba(123, 103, 231, 0.12);
}

.input-area input[type=text]::placeholder {
  color: #9399bb;
}

.send-button {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: linear-gradient(145deg, #9e91ff, #7160cc);
  color: white;
  font-size: 22px;
  font-weight: 500;
  box-shadow: 0 0 18px rgba(125, 104, 231, 0.2);
  cursor: pointer;
}

.send-button:active {
  transform: scale(0.95);
}

.send-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.call-button {
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  border: 1px solid rgba(150, 153, 255, 0.35);
  border-radius: 50%;
  background: rgba(30, 38, 70, 0.95);
  color: white;
  font-size: 20px;
  cursor: pointer;
}

.call-button:active {
  transform: scale(0.95);
}

.call-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.call-button.live {
  border-color: transparent;
  background: linear-gradient(145deg, #ff7a8a, #d6455d);
  box-shadow: 0 0 18px rgba(230, 80, 105, 0.3);
}

.gear {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border: 1px solid rgba(150, 153, 255, 0.3);
  border-radius: 50%;
  background: rgba(30, 38, 70, 0.9);
  color: white;
  font-size: 18px;
  cursor: pointer;
}

.gear:active {
  transform: scale(0.95);
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: none;
  align-items: flex-end;
  justify-content: center;
  background: rgba(4, 6, 14, 0.62);
}

.overlay.open {
  display: flex;
}

.sheet {
  width: 100%;
  max-width: 520px;
  max-height: 86dvh;
  overflow-y: auto;
  padding: 18px 18px 30px;
  border: 1px solid rgba(150, 153, 255, 0.25);
  border-bottom: none;
  border-radius: 24px 24px 0 0;
  background: linear-gradient(180deg, #171f3d, #0d1226);
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sheet-head h2 {
  margin: 0;
  font-size: 18px;
  letter-spacing: 1px;
}

.close {
  width: 38px;
  height: 38px;
  border: none;
  border-radius: 50%;
  background: rgba(60, 70, 120, 0.5);
  color: white;
  font-size: 16px;
  cursor: pointer;
}

.hint {
  margin: 8px 0 14px;
  color: #a9add0;
  font-size: 12.5px;
  line-height: 1.5;
}

.group-title {
  margin: 20px 0 4px;
  color: #c3b9ff;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 1.2px;
  text-transform: uppercase;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 0;
  border-bottom: 1px solid rgba(185, 175, 255, 0.1);
  font-size: 15px;
}

.row small {
  display: block;
  margin-top: 3px;
  color: #9399bb;
  font-size: 11.5px;
  line-height: 1.4;
}

.row select {
  max-width: 55%;
  padding: 9px 10px;
  border: 1px solid rgba(150, 153, 255, 0.3);
  border-radius: 12px;
  background: rgba(21, 27, 47, 0.95);
  color: white;
  font-size: 16px;
}

.row.col {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.row input[type=range] {
  width: 100%;
  accent-color: #9e91ff;
}

.row input[type=checkbox] {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  accent-color: #9e91ff;
}

.reset {
  width: 100%;
  margin-top: 22px;
  padding: 13px;
  border: 1px solid rgba(150, 153, 255, 0.3);
  border-radius: 14px;
  background: rgba(30, 38, 70, 0.8);
  color: #d9d3ff;
  font-size: 15px;
  cursor: pointer;
}

.mem-empty {
  padding: 10px 0;
  color: #9399bb;
  font-size: 13px;
}

.mem-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid rgba(185, 175, 255, 0.1);
  font-size: 14px;
  line-height: 1.45;
}

.mem-del {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: rgba(60, 70, 120, 0.5);
  color: #d9d3ff;
  font-size: 13px;
  cursor: pointer;
}

.mem-add {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.mem-add input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid rgba(150, 153, 255, 0.3);
  border-radius: 12px;
  outline: none;
  background: rgba(21, 27, 47, 0.95);
  color: white;
  font-size: 16px;
}

.mem-add button {
  padding: 0 16px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(145deg, #9e91ff, #7160cc);
  color: white;
  font-size: 15px;
  cursor: pointer;
}

@media (max-height: 500px) {
  .header {
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .avatar {
    width: 38px;
    height: 38px;
  }

  .chat {
    padding-top: 10px;
    padding-bottom: 10px;
  }

  .input-area {
    padding-top: 8px;
    padding-bottom: 8px;
  }
}
</style>
</head>

<body>
<div class="app">

  <header class="header">
    <div class="avatar" id="avatar">☾</div>

    <div class="header-text">
      <h1>Luna</h1>
      <p>Your little corner of the night ✨</p>
    </div>

    <div class="status">
      <span class="status-dot"></span>
      <span id="statusText">Here with you</span>
    </div>

    <button class="gear" id="gear" aria-label="Settings">⚙️</button>
  </header>

  <main class="chat" id="chat">
    <div class="message luna">
      Hey... I'm Luna. 🌙

      I'm happy you're here.
      Tell me, what's on your mind tonight?
    </div>
  </main>

  <div class="input-area">
    <button class="call-button" id="call" aria-label="Start a voice call">
      📞
    </button>

    <button class="call-button" id="photoBtn" aria-label="Send a photo">
      📷
    </button>

    <input type="file" id="photoInput" accept="image/*" style="display:none">

    <input
      id="input"
      type="text"
      placeholder="Whisper something to Luna..."
      autocomplete="off"
    >

    <button class="send-button" id="send" aria-label="Send message">
      ↑
    </button>
  </div>

</div>

<div class="overlay" id="overlay">
  <div class="sheet">
    <div class="sheet-head">
      <h2>Settings</h2>
      <button class="close" id="closeSettings" aria-label="Close settings">✕</button>
    </div>

    <p class="hint">Language, voice, style and mood apply on your next call (mood works right away in chat). Volume changes right away. Saved on this phone.</p>

    <label class="row">
      <span>Language</span>
      <select id="setLanguage">${LANGUAGE_OPTIONS}</select>
    </label>

    <label class="row">
      <span>Voice</span>
      <select id="setVoice">
        <option value="">Luna's default</option>
        ${VOICE_OPTIONS}
      </select>
    </label>

    <label class="row">
      <span>Style</span>
      <select id="setStyle">
        <option value="soft">Soft and breathy</option>
        <option value="clear">Clear and normal</option>
        <option value="playful">Playful</option>
      </select>
    </label>

    <label class="row">
      <span>Mood</span>
      <select id="setMood">${MOOD_OPTIONS}</select>
    </label>

    <label class="row col">
      <span>Luna's volume <b id="volLabel"></b></span>
      <input type="range" id="setVolume" min="0.5" max="3" step="0.1">
    </label>

    <div class="group-title">Microphone</div>
    <p class="hint">Mic changes apply on your next call and may ask for mic permission again. If Luna's volume keeps jumping up and down, try turning off echo cancellation (headphones help) or auto gain.</p>

    <label class="row">
      <span>Echo cancellation<small>Stops Luna from hearing herself through the speaker.</small></span>
      <input type="checkbox" id="setEcho">
    </label>

    <label class="row">
      <span>Noise suppression<small>Can cut off short words like "no". Off is usually better.</small></span>
      <input type="checkbox" id="setNoise">
    </label>

    <label class="row">
      <span>Auto gain<small>Raises or lowers your mic level on its own.</small></span>
      <input type="checkbox" id="setGain">
    </label>

    <div class="group-title">Memory</div>
    <p class="hint">Luna picks up lasting things from your text chats, like your name, people and plans, and uses them in chats and calls. She doesn't save things from calls yet. Stored on this phone only.</p>

    <label class="row">
      <span>Let Luna remember<small>You can also say "remember this" in chat.</small></span>
      <input type="checkbox" id="setMemory">
    </label>

    <div id="memList"></div>

    <div class="mem-add">
      <input id="memInput" type="text" placeholder="Add something for Luna to remember..." autocomplete="off" maxlength="200">
      <button id="memAdd">Add</button>
    </div>

    <button class="reset" id="clearMemory">Clear all memories</button>

    <button class="reset" id="resetSettings">Reset to defaults</button>
  </div>
</div>

<script>
const chat = document.getElementById('chat');
const input = document.getElementById('input');
const send = document.getElementById('send');
const callBtn = document.getElementById('call');
const photoBtn = document.getElementById('photoBtn');
const photoInput = document.getElementById('photoInput');
const avatar = document.getElementById('avatar');
const statusText = document.getElementById('statusText');

const history = [];

function addMessage(text, type) {
  const div = document.createElement('div');
  div.className = 'message ' + type;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

function addPhotoMessage(url, caption) {
  const div = document.createElement('div');
  div.className = 'message user';

  const img = document.createElement('img');
  img.className = 'photo';
  img.src = url;
  img.alt = 'Your photo';
  img.addEventListener('load', function() {
    chat.scrollTop = chat.scrollHeight;
  });
  div.appendChild(img);

  if (caption) {
    const cap = document.createElement('div');
    cap.className = 'caption';
    cap.textContent = caption;
    div.appendChild(cap);
  }

  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

// Shrinks a photo so it uploads fast and Gemini accepts it.
function preparePhoto(file) {
  return new Promise(function(resolve, reject) {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = function() {
      const maxSide = 1024;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      const scale = Math.min(1, maxSide / Math.max(w, h));

      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      URL.revokeObjectURL(objectUrl);

      resolve({
        mimeType: 'image/jpeg',
        data: dataUrl.split(',')[1],
        url: dataUrl
      });
    };

    img.onerror = function() {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not open that photo.'));
    };

    img.src = objectUrl;
  });
}

async function sendMessage(photo) {
  const text = input.value.trim();

  if ((!text && !photo) || send.disabled) return;

  input.value = '';

  if (photo) {
    addPhotoMessage(photo.url, text);
  } else {
    addMessage(text, 'user');
  }

  const content = text || '[sent a photo]';

  history.push({
    role: 'user',
    content: content
  });

  send.disabled = true;

  const typing = addMessage('Luna is thinking... 🌙', 'typing');

  try {
    const response = await fetch('/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        history: history.slice(-20),
        image: photo ? { mimeType: photo.mimeType, data: photo.data } : null,
        mood: settings.mood,
        memories: settings.memoryOn ? memories : []
      })
    });

    const data = await response.json();

    typing.remove();

    if (!response.ok || !data.reply) {
      addMessage(
        data.error || 'Something went wrong. Try again in a moment.',
        'luna'
      );
    } else {
      addMessage(data.reply, 'luna');

      history.push({
        role: 'assistant',
        content: data.reply
      });

      noteTurn(content);
    }

  } catch (error) {
    typing.remove();
    addMessage(
      'I couldn’t connect just now. Try again in a moment. 🌙',
      'luna'
    );
  }

  send.disabled = false;
  input.focus();
  chat.scrollTop = chat.scrollHeight;
}

send.addEventListener('click', function() {
  sendMessage();
});

input.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendMessage();
  }
});

// Photo button: pick a photo, shrink it, and send it right away.
// Anything typed in the text box is sent along as the caption.
photoBtn.addEventListener('click', function() {
  if (send.disabled) return;
  photoInput.click();
});

photoInput.addEventListener('change', async function() {
  const file = photoInput.files && photoInput.files[0];

  // Reset so picking the same photo again still works.
  photoInput.value = '';

  if (!file) return;

  try {
    const photo = await preparePhoto(file);
    sendMessage(photo);
  } catch (error) {
    addMessage('I couldn’t open that photo. Try another one? 🌙', 'luna');
  }
});

// ---------------------------------------------------------------
// Voice call (Gemini Live API)
// ---------------------------------------------------------------

// ---------------------------------------------------------------
// Settings (saved on this phone)
// ---------------------------------------------------------------

const DEFAULT_SETTINGS = {
  language: 'en-US',
  voice: '',
  style: 'soft',
  volume: 1.5,
  echo: true,
  noise: false,
  gain: true,
  mood: 'default',
  memoryOn: true
};

function loadSettings() {
  try {
    const raw = localStorage.getItem('luna-settings');
    if (raw) {
      return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw));
    }
  } catch (e) {}

  return Object.assign({}, DEFAULT_SETTINGS);
}

function saveSettings() {
  try {
    localStorage.setItem('luna-settings', JSON.stringify(settings));
  } catch (e) {}
}

let settings = loadSettings();

// When a mic setting changes, the old mic stream is replaced on the next call.
let micDirty = false;

const overlay = document.getElementById('overlay');
const gearBtn = document.getElementById('gear');
const closeSettingsBtn = document.getElementById('closeSettings');
const setLanguage = document.getElementById('setLanguage');
const setVoice = document.getElementById('setVoice');
const setStyle = document.getElementById('setStyle');
const setVolume = document.getElementById('setVolume');
const volLabel = document.getElementById('volLabel');
const setEcho = document.getElementById('setEcho');
const setNoise = document.getElementById('setNoise');
const setGain = document.getElementById('setGain');
const resetBtn = document.getElementById('resetSettings');

// ---------------------------------------------------------------
// Memory (saved on this phone)
// ---------------------------------------------------------------

const memList = document.getElementById('memList');
const memInput = document.getElementById('memInput');
const memAdd = document.getElementById('memAdd');
const clearMemoryBtn = document.getElementById('clearMemory');
const setMood = document.getElementById('setMood');
const setMemory = document.getElementById('setMemory');

function loadMemories() {
  try {
    const raw = localStorage.getItem('luna-memory');
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list.map(String).slice(0, 40);
    }
  } catch (e) {}

  return [];
}

function saveMemories() {
  try {
    localStorage.setItem('luna-memory', JSON.stringify(memories));
  } catch (e) {}
}

let memories = loadMemories();
let memoryBusy = false;
let userTurns = 0;

function renderMemories() {
  memList.textContent = '';

  if (!memories.length) {
    const empty = document.createElement('div');
    empty.className = 'mem-empty';
    empty.textContent = 'Nothing saved yet.';
    memList.appendChild(empty);
    return;
  }

  memories.forEach(function(text, index) {
    const row = document.createElement('div');
    row.className = 'mem-item';

    const label = document.createElement('span');
    label.textContent = text;

    const del = document.createElement('button');
    del.className = 'mem-del';
    del.textContent = '✕';
    del.setAttribute('aria-label', 'Forget this');

    del.addEventListener('click', function() {
      memories.splice(index, 1);
      saveMemories();
      renderMemories();
    });

    row.appendChild(label);
    row.appendChild(del);
    memList.appendChild(row);
  });
}

// Asks the server to update the memory list from the recent chat.
async function updateMemory() {
  if (memoryBusy) return;
  memoryBusy = true;

  try {
    const response = await fetch('/remember', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        history: history.slice(-12),
        memories: memories
      })
    });

    const data = await response.json();

    if (response.ok && Array.isArray(data.memories)) {
      memories = data.memories;
      saveMemories();
      renderMemories();
    }
  } catch (e) {
    console.error('Memory update failed:', e);
  }

  memoryBusy = false;
}

// Called after every reply. Updates memory every few messages,
// or right away when you say "remember".
function noteTurn(text) {
  userTurns++;

  if (!settings.memoryOn) return;

  if (userTurns % 4 === 0 || /remember|don'?t forget/i.test(text)) {
    updateMemory();
  }
}

function addManualMemory() {
  const text = memInput.value.trim().slice(0, 200);

  if (!text) return;

  memories.push(text);
  memories = memories.slice(-40);
  saveMemories();
  renderMemories();
  memInput.value = '';
}

memAdd.addEventListener('click', addManualMemory);

memInput.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    addManualMemory();
  }
});

clearMemoryBtn.addEventListener('click', function() {
  if (confirm('Make Luna forget everything she remembers about you?')) {
    memories = [];
    saveMemories();
    renderMemories();
  }
});

function showSettings() {
  setMood.value = settings.mood;
  setMemory.checked = !!settings.memoryOn;
  renderMemories();

  setLanguage.value = settings.language;
  setVoice.value = settings.voice;
  setStyle.value = settings.style;
  setVolume.value = settings.volume;
  volLabel.textContent = Number(settings.volume).toFixed(1) + 'x';
  setEcho.checked = !!settings.echo;
  setNoise.checked = !!settings.noise;
  setGain.checked = !!settings.gain;
}

showSettings();

gearBtn.addEventListener('click', function() {
  showSettings();
  overlay.classList.add('open');
});

closeSettingsBtn.addEventListener('click', function() {
  overlay.classList.remove('open');
});

overlay.addEventListener('click', function(e) {
  if (e.target === overlay) {
    overlay.classList.remove('open');
  }
});

setLanguage.addEventListener('change', function() {
  settings.language = setLanguage.value;
  saveSettings();
});

setVoice.addEventListener('change', function() {
  settings.voice = setVoice.value;
  saveSettings();
});

setStyle.addEventListener('change', function() {
  settings.style = setStyle.value;
  saveSettings();
});

setMood.addEventListener('change', function() {
  settings.mood = setMood.value;
  saveSettings();
});

setMemory.addEventListener('change', function() {
  settings.memoryOn = setMemory.checked;
  saveSettings();
});

setVolume.addEventListener('input', function() {
  settings.volume = Number(setVolume.value);
  volLabel.textContent = settings.volume.toFixed(1) + 'x';
  saveSettings();

  // Change the volume right away if a call is running.
  if (call && call.gain) {
    call.gain.gain.value = settings.volume;
  }
});

setEcho.addEventListener('change', function() {
  settings.echo = setEcho.checked;
  micDirty = true;
  saveSettings();
});

setNoise.addEventListener('change', function() {
  settings.noise = setNoise.checked;
  micDirty = true;
  saveSettings();
});

setGain.addEventListener('change', function() {
  settings.gain = setGain.checked;
  micDirty = true;
  saveSettings();
});

resetBtn.addEventListener('click', function() {
  settings = Object.assign({}, DEFAULT_SETTINGS);
  micDirty = true;
  saveSettings();
  showSettings();

  if (call && call.gain) {
    call.gain.gain.value = settings.volume;
  }
});

// ---------------------------------------------------------------
// Voice call (Gemini Live API) setup
// ---------------------------------------------------------------

const LIVE_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=';

let call = null;

// The mic stream is kept between calls so the permission popup
// doesn't show up again every time you start a call.
let micStream = null;

async function getMic() {
  // A mic setting changed, so throw away the old stream and ask for a fresh one.
  if (micDirty) {
    releaseMic();
    micDirty = false;
  }

  if (micStream && micStream.getAudioTracks().some(function(track) {
    return track.readyState === 'live' && !track.muted;
  })) {
    micStream.getAudioTracks().forEach(function(track) {
      track.enabled = true;
    });
    return micStream;
  }

  micStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: settings.echo,
      noiseSuppression: settings.noise,
      autoGainControl: settings.gain
    }
  });

  return micStream;
}

function muteMic() {
  if (!micStream) return;

  micStream.getAudioTracks().forEach(function(track) {
    track.enabled = false;
  });
}

function releaseMic() {
  if (!micStream) return;

  micStream.getTracks().forEach(function(track) {
    track.stop();
  });

  micStream = null;
}

// Fully release the mic if the app goes to the background and no call is running.
document.addEventListener('visibilitychange', function() {
  if (document.hidden && !call) {
    releaseMic();
  }
});

function setCallUI(live, label) {
  statusText.textContent = label;

  if (live) {
    callBtn.classList.add('live');
    callBtn.textContent = '✕';
    callBtn.setAttribute('aria-label', 'End the call');
    avatar.classList.add('live');
  } else {
    callBtn.classList.remove('live');
    callBtn.textContent = '📞';
    callBtn.setAttribute('aria-label', 'Start a voice call');
    avatar.classList.remove('live');
  }
}

function downsample(float32, inRate, outRate) {
  const ratio = inRate / outRate;
  const outLength = Math.floor(float32.length / ratio);
  const out = new Int16Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), float32.length);
    let sum = 0;
    let count = 0;

    for (let j = start; j < end; j++) {
      sum += float32[j];
      count++;
    }

    let sample = count ? sum / count : 0;
    sample = Math.max(-1, Math.min(1, sample));
    out[i] = sample < 0 ? sample * 32768 : sample * 32767;
  }

  return out;
}

function int16ToBase64(int16) {
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 8192;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }

  return btoa(binary);
}

function playChunk(b64) {
  if (!call) return;

  const binary = atob(b64);
  const length = Math.floor(binary.length / 2);

  if (!length) return;

  const buffer = call.ctx.createBuffer(1, length, 24000);
  const channel = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    let value = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
    if (value >= 32768) value -= 65536;
    channel[i] = value / 32768;
  }

  const source = call.ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(call.gain);

  const startAt = Math.max(call.ctx.currentTime + 0.02, call.nextTime);
  source.start(startAt);
  call.nextTime = startAt + buffer.duration;

  call.sources.push(source);

  source.onended = function() {
    if (!call) return;
    const index = call.sources.indexOf(source);
    if (index > -1) call.sources.splice(index, 1);
    if (call.sources.length === 0 && call.ready) {
      statusText.textContent = 'Listening...';
    }
  };

  statusText.textContent = 'Luna is talking...';
}

function stopPlayback() {
  if (!call) return;

  call.sources.forEach(function(source) {
    try {
      source.stop();
    } catch (e) {}
  });

  call.sources = [];
  call.nextTime = 0;
}

function handleServerMessage(msg) {
  if (msg.setupComplete) {
    call.ready = true;
    setCallUI(true, 'Listening...');
    callBtn.disabled = false;
    return;
  }

  const content = msg.serverContent;

  if (!content) return;

  if (content.interrupted) {
    stopPlayback();
    statusText.textContent = 'Listening...';
    return;
  }

  const parts = content.modelTurn && content.modelTurn.parts;

  if (parts) {
    parts.forEach(function(part) {
      if (part.inlineData && part.inlineData.data) {
        playChunk(part.inlineData.data);
      }
    });
  }
}

function endCall(message) {
  if (!call) return;

  const current = call;
  call = null;

  try {
    current.proc.disconnect();
    current.source.disconnect();
  } catch (e) {}

  // Mute the mic instead of stopping it, so the next call
  // doesn't need a new permission popup.
  muteMic();

  try {
    current.sources.forEach(function(source) {
      source.stop();
    });
  } catch (e) {}

  try {
    current.ws.close();
  } catch (e) {}

  try {
    current.ctx.close();
  } catch (e) {}

  setCallUI(false, 'Here with you');
  callBtn.disabled = false;

  if (message) {
    addMessage(message, 'luna');
  }
}

async function startCall() {
  callBtn.disabled = true;
  statusText.textContent = 'Connecting...';

  let stream = null;
  let ctx = null;

  try {
    const tokenResponse = await fetch('/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        voice: settings.voice,
        language: settings.language,
        style: settings.style,
        mood: settings.mood,
        memories: settings.memoryOn ? memories : []
      })
    });
    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.token) {
      throw new Error(tokenData.error || 'Could not start a call.');
    }

    stream = await getMic();

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    await ctx.resume();

    const ws = new WebSocket(LIVE_URL + encodeURIComponent(tokenData.token));

    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);

    call = {
      ws: ws,
      ctx: ctx,
      stream: stream,
      source: source,
      proc: proc,
      sources: [],
      nextTime: 0,
      ready: false,
      gain: null
    };

    // Luna's volume comes from the settings panel. The compressor keeps loud
    // parts from clipping and evens out her volume a little.
    call.gain = ctx.createGain();
    call.gain.gain.value = settings.volume;

    const compressor = ctx.createDynamicsCompressor();
    call.gain.connect(compressor);
    compressor.connect(ctx.destination);

    proc.onaudioprocess = function(event) {
      if (!call || !call.ready || ws.readyState !== 1) return;

      const samples = event.inputBuffer.getChannelData(0);
      const pcm = downsample(samples, ctx.sampleRate, 16000);

      ws.send(JSON.stringify({
        realtimeInput: {
          audio: {
            data: int16ToBase64(pcm),
            mimeType: 'audio/pcm;rate=16000'
          }
        }
      }));
    };

    source.connect(proc);
    proc.connect(ctx.destination);

    ws.onopen = function() {
      ws.send(JSON.stringify({
        setup: {
          model: 'models/' + tokenData.model,
          generationConfig: {
            responseModalities: ['AUDIO'],
            temperature: 0.7,
            speechConfig: {
              languageCode: tokenData.language,
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: tokenData.voice
                }
              }
            }
          },
          systemInstruction: {
            parts: [{
              text: tokenData.prompt
            }]
          }
        }
      }));
    };

    ws.onmessage = async function(event) {
      try {
        let text = event.data;

        if (typeof text !== 'string') {
          text = await new Response(text).text();
        }

        handleServerMessage(JSON.parse(text));
      } catch (e) {
        console.error('Bad message from Gemini:', e);
      }
    };

    ws.onerror = function() {
      endCall('The call dropped. Tap the phone to try again. 🌙');
    };

    ws.onclose = function(event) {
      if (call && call.ws === ws) {
        console.log('Call closed:', event.code, event.reason);
        endCall(event.code === 1000 ? '' : 'The call ended. Tap the phone to try again. 🌙');
      }
    };

  } catch (error) {
    console.error('Call error:', error);

    // If the mic itself failed, clear it so the next try asks again.
    // Otherwise just mute it and keep the permission.
    if (stream) {
      muteMic();
    } else {
      releaseMic();
    }

    if (ctx) {
      try {
        ctx.close();
      } catch (e) {}
    }

    call = null;
    setCallUI(false, 'Here with you');
    callBtn.disabled = false;

    addMessage(
      'I couldn’t start the call: ' + (error && error.message ? error.message : 'unknown problem') + ' 🌙',
      'luna'
    );
  }
}

callBtn.addEventListener('click', function() {
  if (call) {
    endCall('');
  } else {
    startCall();
  }
});

// iPhone keyboard and viewport adjustment
const vv = window.visualViewport;

function fit() {
  if (vv) {
    document.body.style.height = vv.height + 'px';
    document.body.style.top = vv.offsetTop + 'px';
  } else {
    document.body.style.height = window.innerHeight + 'px';
    document.body.style.top = '0px';
  }
}

if (vv) {
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
}

window.addEventListener('resize', fit);
fit();
</script>

</body>
</html>`;

const server = http.createServer(async (req, res) => {

  const urlObj = new URL(req.url, 'http://localhost');
  const pathname = urlObj.pathname;

  if (req.method === 'GET' && pathname === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8'
    });
    res.end(PAGE);
    return;
  }

  if (req.method === 'GET' && (pathname === '/apple-touch-icon.png' || pathname === '/apple-touch-icon-precomposed.png')) {
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400'
    });
    res.end(ICON_180);
    return;
  }

  if (req.method === 'GET' && pathname === '/icon-512.png') {
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400'
    });
    res.end(ICON_512);
    return;
  }

  if (req.method === 'GET' && pathname === '/manifest.json') {
    res.writeHead(200, {
      'Content-Type': 'application/manifest+json'
    });
    res.end(MANIFEST);
    return;
  }

  // Creates a short-lived token so the phone can talk to Gemini Live
  // directly without ever seeing your real API key.
  if (req.method === 'POST' && pathname === '/token') {

    if (!API_KEY) {
      res.writeHead(500, {
        'Content-Type': 'application/json'
      });
      res.end(JSON.stringify({
        error: 'Gemini API key is missing.'
      }));
      return;
    }

    try {
      const now = Date.now();

      // Settings from the panel in the app. Anything unknown falls back to the defaults.
      let input = {};

      try {
        input = JSON.parse((await readBody(req)) || '{}');
      } catch (e) {
        input = {};
      }

      const requestedVoice = input.voice;
      const requestedLanguage = input.language;
      const requestedStyle = input.style;
      const mood = Object.prototype.hasOwnProperty.call(MOODS, input.mood) ? input.mood : 'default';
      const memories = cleanMemories(input.memories);

      const voice = VOICES.includes(requestedVoice) ? requestedVoice : LIVE_VOICE;
      const languageInfo =
        LANGUAGES.find(function(l) { return l.code === requestedLanguage; }) ||
        LANGUAGES.find(function(l) { return l.code === LIVE_LANGUAGE; }) ||
        LANGUAGES[0];
      const language = languageInfo.code;
      const style = Object.prototype.hasOwnProperty.call(VOICE_STYLES, requestedStyle) ? requestedStyle : 'soft';
      const voicePrompt = buildVoicePrompt(style, languageInfo.name, mood, memories);

      // The voice, language and personality are baked into the token itself.
      // Before, only the model and AUDIO were in here, so the token's settings
      // could win over what the phone sent, and Luna fell back to the default
      // voice and guessed the language on her own.
      const tokenResponse = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/auth_tokens',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': API_KEY
          },
          body: JSON.stringify({
            uses: 1,
            expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
            newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
            bidiGenerateContentSetup: {
              model: 'models/' + LIVE_MODEL,
              generationConfig: {
                responseModalities: ['AUDIO'],
                temperature: 0.7,
                speechConfig: {
                  languageCode: language,
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: voice
                    }
                  }
                }
              },
              systemInstruction: {
                parts: [{
                  text: voicePrompt
                }]
              }
            }
          })
        }
      );

      const tokenResult = await tokenResponse.json();

      if (!tokenResponse.ok || !tokenResult.name) {
        console.error('Token error:', JSON.stringify(tokenResult));

        res.writeHead(502, {
          'Content-Type': 'application/json'
        });
        res.end(JSON.stringify({
          error: 'Could not start a call right now.'
        }));
        return;
      }

      res.writeHead(200, {
        'Content-Type': 'application/json'
      });
      res.end(JSON.stringify({
        token: tokenResult.name,
        model: LIVE_MODEL,
        voice: voice,
        language: language,
        prompt: voicePrompt
      }));

    } catch (error) {
      console.error('Token server error:', error);

      res.writeHead(500, {
        'Content-Type': 'application/json'
      });
      res.end(JSON.stringify({
        error: 'Something went wrong on Luna’s server.'
      }));
    }

    return;
  }

  // Reads the recent chat and returns an updated list of things worth remembering.
  if (req.method === 'POST' && pathname === '/remember') {

    try {
      if (!API_KEY) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Gemini API key is missing.' }));
        return;
      }

      const data = JSON.parse((await readBody(req)) || '{}');
      const current = cleanMemories(data.memories);
      const recent = (Array.isArray(data.history) ? data.history : [])
        .slice(-12)
        .map(function(m) {
          return (m.role === 'assistant' ? 'Luna' : 'User') + ': ' + String(m.content || '').slice(0, 600);
        })
        .join('\n');

      const instruction =
        'You keep a short memory list about a user for their personal AI friend, Luna.\n\n' +
        'Current memory list (JSON):\n' + JSON.stringify(current) + '\n\n' +
        'Recent conversation:\n' + recent + '\n\n' +
        'Return the full updated memory list as JSON in exactly this shape: {"memories": ["...", "..."]}\n' +
        'Rules:\n' +
        '- Keep existing memories that are still true. Fix or remove ones the user contradicted.\n' +
        '- Add new lasting facts the user shared about themselves: name, likes and dislikes, people in their life, plans, routines, goals, things they are going through.\n' +
        '- Each memory is one short plain sentence, written about "the user" or by their name.\n' +
        '- Do not save passwords, card or bank numbers, ID numbers, addresses, or other secrets.\n' +
        '- Do not save small talk, one-off moods, or things Luna said.\n' +
        '- No duplicates. Maximum 40 memories.\n' +
        '- Write memories in English.';

      const geminiResponse = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + API_KEY,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: instruction }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 1500,
              responseMimeType: 'application/json'
            }
          })
        }
      );

      const result = await geminiResponse.json();

      if (!geminiResponse.ok) {
        console.error('Memory error:', result);
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Could not update memory.' }));
        return;
      }

      let updated = current;

      try {
        const text = result.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(text);
        const cleaned = cleanMemories(parsed.memories);

        // Never wipe everything because of one odd answer.
        if (cleaned.length > 0 || current.length === 0) {
          updated = cleaned;
        }
      } catch (e) {
        console.error('Memory parse error:', e);
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ memories: updated }));

    } catch (error) {
      console.error('Remember server error:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Something went wrong on Luna’s server.' }));
    }

    return;
  }

  if (req.method === 'POST' && pathname === '/chat') {

    let body = '';
    let tooBig = false;

    req.on('data', chunk => {
      body += chunk;

      // Photos are shrunk on the phone, so anything this big is not right.
      if (body.length > 8000000) {
        tooBig = true;
        req.destroy();
      }
    });

    req.on('end', async () => {

      if (tooBig) return;

      try {
        const data = JSON.parse(body);
        const history = data.history || [];
        const chatMood = Object.prototype.hasOwnProperty.call(MOODS, data.mood) ? data.mood : 'default';
        const chatMemories = cleanMemories(data.memories);

        // Optional photo that goes with the last message.
        const image =
          data.image &&
          typeof data.image.data === 'string' &&
          /^image\/(jpeg|png|webp|gif)$/.test(data.image.mimeType)
            ? data.image
            : null;

        if (!API_KEY) {
          res.writeHead(500, {
            'Content-Type': 'application/json'
          });
          res.end(JSON.stringify({
            error: 'Gemini API key is missing.'
          }));
          return;
        }

        const contents = history.map(msg => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{
            text: String(msg.content || '')
          }]
        }));

        if (image && contents.length) {
          const last = contents[contents.length - 1];

          if (last.role === 'user') {
            const lastText = last.parts[0].text;

            last.parts = [
              {
                inlineData: {
                  mimeType: image.mimeType,
                  data: image.data
                }
              },
              {
                text: lastText === '[sent a photo]' ? 'Here is a photo I am sending you.' : lastText
              }
            ];
          }
        }

        const geminiResponse = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + API_KEY,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{
                  text: SYSTEM_PROMPT + moodLine(chatMood) + memoryBlock(chatMemories)
                }]
              },
              contents,
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: 500
              }
            })
          }
        );

        const result = await geminiResponse.json();

        if (!geminiResponse.ok) {
          console.error('Gemini error:', JSON.stringify(result));

          res.writeHead(502, {
            'Content-Type': 'application/json'
          });

          res.end(JSON.stringify({
            error: 'Luna could not reach Gemini. Please try again.'
          }));
          return;
        }

        const reply =
          result.candidates?.[0]?.content?.parts?.[0]?.text ||
          'I’m here... but I couldn’t find the words just now. 🌙';

        res.writeHead(200, {
          'Content-Type': 'application/json'
        });

        res.end(JSON.stringify({
          reply: reply
        }));

      } catch (error) {
        console.error('Server error:', error);

        res.writeHead(500, {
          'Content-Type': 'application/json'
        });

        res.end(JSON.stringify({
          error: 'Something went wrong on Luna’s server.'
        }));
      }
    });

    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log('Luna is running on port ' + PORT);
});
