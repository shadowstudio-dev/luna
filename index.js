const http = require("http");
const port = process.env.PORT || 3000;

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/chat") {
    const message = url.searchParams.get("message") || "";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ reply: "You said: " + message }));
    return;
  }

  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Luna is online");
}).listen(port);
