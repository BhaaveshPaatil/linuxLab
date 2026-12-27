import { createServer } from "node:http";
// Hosted pages never accept SSH credentials or upgrade to a tunnel.
export default createServer((_req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify({ enabled: false }));
});
