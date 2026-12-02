const http = require('http');

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

const SYSTEM_PROMPT = `
You are Luna, a personal AI companion.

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

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<meta name="theme-color" content="#101426">
<title>Luna 🌙</title>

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
  gap: 10px;
  padding: 13px 16px;
  border-top: 1px solid rgba(185, 175, 255, 0.12);
  background: rgba(9, 13, 25, 0.82);
  backdrop-filter: blur(18px);
}

.input-area input {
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

.input-area input:focus {
  border-color: rgba(174, 159, 255, 0.75);
  box-shadow: 0 0 16px rgba(123, 103, 231, 0.12);
}

.input-area input::placeholder {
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
    <div class="avatar">☾</div>

    <div class="header-text">
      <h1>Luna</h1>
      <p>Your little corner of the night ✨</p>
    </div>

    <div class="status">
      <span class="status-dot"></span>
      Here with you
    </div>
  </header>

  <main class="chat" id="chat">
    <div class="message luna">
      Hey... I'm Luna. 🌙

      I'm happy you're here.
      Tell me, what's on your mind tonight?
    </div>
  </main>

  <div class="input-area">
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

  history.push({
    role: 'user',
    content: text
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
        history: history.slice(-20)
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

send.addEventListener('click', sendMessage);

input.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendMessage();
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

  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8'
    });
    res.end(PAGE);
    return;
  }

  if (req.method === 'POST' && req.url === '/chat') {

    let body = '';

    req.on('data', chunk => {
      body += chunk;
    });

    req.on('end', async () => {

      try {
        const data = JSON.parse(body);
        const history = data.history || [];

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
                  text: SYSTEM_PROMPT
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
          console.error('Gemini error:', result);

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
