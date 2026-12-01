const http = require('http');

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

const SYSTEM_PROMPT = `
You are Luna, a personal AI companion.
You are warm, feminine, gentle, playful, caring, and calm.
Speak naturally, like a real person having a late-night conversation.
Keep responses natural and not overly long.
Be affectionate when appropriate, but never force it.
Do not call the user bro.
Respond in the same language the user uses.
`;

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<meta name="theme-color" content="#101426">
<title>Luna</title>

<style>
* {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: #101426;
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  color: #f4f1ff;
}

body {
  position: fixed;
  width: 100%;
  height: 100%;
  background:
    radial-gradient(circle at top right, #292448, transparent 45%),
    linear-gradient(160deg, #101426, #171b30);
}

.app {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 12px 16px;
}

.header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 4px 18px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #a997ff, #6651b9);
  box-shadow: 0 0 20px rgba(151,120,255,0.22);
  font-size: 24px;
}

.header-text h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.header-text p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #aaa6c9;
}

.chat {
  flex: 1;
  overflow-y: auto;
  padding: 20px 2px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overscroll-behavior: contain;
}

.message {
  max-width: 85%;
  padding: 13px 16px;
  border-radius: 20px;
  font-size: 15px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.user {
  align-self: flex-end;
  background: linear-gradient(135deg, #7762c9, #59499c);
  border-bottom-right-radius: 6px;
}

.luna {
  align-self: flex-start;
  background: rgba(255,255,255,0.07);
  border: 1px solid rgba(255,255,255,0.05);
  border-bottom-left-radius: 6px;
}

.typing {
  color: #aaa6c9;
  font-size: 13px;
  padding: 4px 10px;
}

.input-area {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  background: transparent;
}

input {
  flex: 1;
  min-width: 0;
  padding: 15px 18px;
  border-radius: 25px;
  outline: none;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.06);
  color: white;
  font-size: 16px;
}

input::placeholder {
  color: #aaa6c9;
}

button {
  width: 50px;
  height: 50px;
  border: none;
  border-radius: 50%;
  background: linear-gradient(145deg, #a997ff, #715bc8);
  color: white;
  font-size: 20px;
  cursor: pointer;
  flex-shrink: 0;
}

button:disabled {
  opacity: 0.5;
}

</style>
</head>

<body>

<div class="app">

  <div class="header">
    <div class="avatar">☾</div>
    <div class="header-text">
      <h1>Luna</h1>
      <p>Your little corner of the night ✨</p>
    </div>
  </div>

  <div class="chat" id="chat">
    <div class="message luna">
      Hey... I'm Luna. 🌙
      I'm happy you're here. How's your night going?
    </div>
  </div>

  <div class="input-area">
    <input id="input" type="text" placeholder="Talk to Luna..." autocomplete="off">
    <button id="send">↑</button>
  </div>

</div>

<script>
const chat = document.getElementById('chat');
const input = document.getElementById('input');
const send = document.getElementById('send');

const history = [];

function addMessage(text, type) {
  const div = document.createElement('div');
  div.className = 'message ' + type;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

async function sendMessage() {
  const text = input.value.trim();
  if (!text || send.disabled) return;

  input.value = '';
  addMessage(text, 'user');
  history.push({ role: 'user', content: text });

  send.disabled = true;

  const typing = addMessage('Luna is thinking... 🌙', 'typing');

  try {
    const response = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: history.slice(-20) })
    });

    const data = await response.json();
    typing.remove();

    if (data.reply) {
      addMessage(data.reply, 'luna');
      history.push({ role: 'assistant', content: data.reply });
    } else {
      addMessage('Something went wrong. Try again in a moment.', 'luna');
    }

  } catch (error) {
    typing.remove();
    addMessage('I couldn’t connect just now. Try again, okay? 🌙', 'luna');
  }

  send.disabled = false;
  input.focus();
}

send.addEventListener('click', sendMessage);

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendMessage();
});

// iPhone keyboard positioning fix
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

  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGE);
    return;
  }

  if (req.method === 'POST' && req.url === '/chat') {

    let body = '';

    req.on('data', chunk => body += chunk);

    req.on('end', async () => {

      try {
        const data = JSON.parse(body);
        const history = data.history || [];

        if (!API_KEY) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing API key' }));
          return;
        }

        const contents = history.map(msg => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }]
        }));

        const geminiResponse = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + API_KEY,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: SYSTEM_PROMPT }]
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

        const reply =
          result.candidates?.[0]?.content?.parts?.[0]?.text ||
          'I’m here... but I couldn’t find the words just now. 🌙';

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ reply }));

      } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Something went wrong.' }));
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
