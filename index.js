// Luna: a small web server that serves a chat page and talks to Gemini.
const http = require('http');

const PORT = process.env.PORT || 3000;
// If your variable in Fadehost has another name, change it here.
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = 'gemini-3.5-flash-lite';

const SYSTEM_PROMPT =
  'You are Luna, a light, playful and calm late-night companion. ' +
  'Keep replies short, warm, casual and a little humorous. ' +
  'Reply in the same language the user writes in.';

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Luna">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#07050d">
<meta name="color-scheme" content="dark">
<title>Luna</title>
<style>
  * { box-sizing: border-box; }
  html { background: #07050d; color-scheme: dark; }
  html, body { margin: 0; }
  body {
    position: fixed; top: 0; left: 0; right: 0; height: 100%;
    background: radial-gradient(circle at 50% -10%, #2a1450 0%, #07050d 60%);
    color: #ece6f7;
    font-family: -apple-system, system-ui, sans-serif;
    display: flex; flex-direction: column;
  }
  header {
    padding: calc(18px + env(safe-area-inset-top)) 16px 12px; text-align: center;
    font-size: 20px; letter-spacing: 3px; color: #c9a8ff;
    text-shadow: 0 0 14px #8a4dff;
  }
  #chat {
    flex: 1; overflow-y: auto; padding: 8px 14px;
    display: flex; flex-direction: column; gap: 10px;
  }
  .msg {
    max-width: 82%; padding: 10px 14px; border-radius: 18px;
    line-height: 1.4; white-space: pre-wrap; word-wrap: break-word;
  }
  .user { align-self: flex-end; background: #5b2fc9; box-shadow: 0 0 12px #5b2fc977; }
  .luna { align-self: flex-start; background: #16101f; border: 1px solid #3a2766; }
  form {
    display: flex; gap: 8px; padding: 10px 12px calc(12px + env(safe-area-inset-bottom));
    background: #0c0814; border-top: 1px solid #2a1f44;
  }
  input {
    flex: 1; font-size: 16px; padding: 12px 14px; border-radius: 22px;
    border: 1px solid #3a2766; background: #120c1d; color: #ece6f7; outline: none;
  }
  input:focus { border-color: #8a4dff; box-shadow: 0 0 10px #8a4dff88; }
  button {
    border: none; border-radius: 22px; padding: 0 20px; font-size: 16px;
    background: #7a3df0; color: white; box-shadow: 0 0 12px #7a3df0aa;
  }
  button:disabled { opacity: 0.5; }
</style>
</head>
<body>
<header>LUNA</header>
<div id="chat"></div>
<form id="form">
  <input id="text" placeholder="Say something to Luna..." autocomplete="off">
  <button id="send" type="submit">Send</button>
</form>
<script>
  const chat = document.getElementById('chat');
  const form = document.getElementById('form');
  const text = document.getElementById('text');
  const send = document.getElementById('send');
  const history = [];

  const vv = window.visualViewport;
  function fit() {
    document.body.style.height = (vv ? vv.height : window.innerHeight) + 'px';
    window.scrollTo(0, 0);
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  fit();

  function addMessage(role, content) {
    const div = document.createElement('div');
    div.className = 'msg ' + (role === 'user' ? 'user' : 'luna');
    div.textContent = content;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    return div;
  }

  addMessage('luna', 'Hey, I am Luna. What is on your mind tonight?');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = text.value.trim();
    if (!message) return;
    text.value = '';
    addMessage('user', message);
    history.push({ role: 'user', text: message });
    send.disabled = true;
    const thinking = addMessage('luna', '...');
    try {
      const res = await fetch('/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ history })
      });
      const data = await res.json();
      const reply = data.reply || data.error || 'Something went wrong.';
      thinking.textContent = reply;
      if (data.reply) history.push({ role: 'model', text: reply });
    } catch (err) {
      thinking.textContent = 'I could not reach the server. Try again.';
    }
    send.disabled = false;
    text.focus();
  });
</script>
</body>
</html>`;

async function askGemini(history) {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    MODEL + ':generateContent?key=' + API_KEY;
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: history.map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }))
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) {
    const msg = (data.error && data.error.message) || 'Gemini error';
    throw new Error(msg);
  }
  const parts = data.candidates && data.candidates[0] &&
    data.candidates[0].content && data.candidates[0].content.parts;
  return parts ? parts.map((p) => p.text || '').join('') : '...';
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGE);
    return;
  }

  if (req.method === 'POST' && req.url === '/chat') {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100000) req.destroy();
    });
    req.on('end', async () => {
      res.setHeader('Content-Type', 'application/json');
      try {
        const { history } = JSON.parse(raw);
        if (!Array.isArray(history) || history.length === 0) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: 'Empty message.' }));
          return;
        }
        // Keep only the last 20 messages to stay small and fast.
        const reply = await askGemini(history.slice(-20));
        res.writeHead(200);
        res.end(JSON.stringify({ reply }));
      } catch (err) {
        console.error('Chat error:', err.message);
        res.writeHead(500);
        res.end(JSON.stringify({ error: 'Luna is having trouble right now. Try again in a moment.' }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => console.log('Luna is online on port ' + PORT));
