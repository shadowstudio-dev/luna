const http = require("http");
const port = process.env.PORT || 3000;
const key = process.env.GEMINI_API_KEY;

async function askGemini(message) {
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: "You are Luna, a friendly, playful assistant. Keep replies short." }],
      },
      contents: [{ role: "user", parts: [{ text: message }] }],
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    return "Gemini error: " + (data.error?.message || response.status);
  }
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "No reply.";
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/chat") {
    const message = url.searchParams.get("message") || "";
    let reply = "Say something first.";
    if (message) {
      try {
        reply = await askGemini(message);
      } catch (err) {
        reply = "Something went wrong: " + err.message;
      }
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ reply }));
    return;
  }

  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Luna is online");
}).listen(port);
