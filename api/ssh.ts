import { createServer } from "node:http";
import { attachGateway, configuration } from "../server/src/ssh/gateway.ts";
const config = configuration(process.env, true);
const server = createServer((_req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify({ enabled: !!config }));
});
attachGateway(server, config);
export default server;
