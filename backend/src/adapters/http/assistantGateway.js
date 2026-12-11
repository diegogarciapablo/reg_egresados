import http from "node:http";

export function createAssistantGateway(upstreamPort, publicPort, releaseDigest) {
  const gateway = http.createServer((req, res) => {
    const host = "127.0.0.1:" + (publicPort ?? gateway.address().port);
    const origin = "http://" + host;
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin)
        || req.headers["sec-fetch-site"] === "cross-site" || req.headers.forwarded
        || Object.keys(req.headers).some(name => name.startsWith("x-forwarded-") || name === "x-real-ip")
        || !req.url.startsWith("/") || req.url.startsWith("//")) {
      res.writeHead(404).end();
      return;
    }
    const upstream = http.request({
      host: "127.0.0.1", port: upstreamPort, path: req.url, method: req.method, headers: req.headers,
    }, response => {
      if (/^[a-f0-9]{64}$/.test(releaseDigest ?? "")) response.headers["x-farol-release-sha256"] = releaseDigest;
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    res.on("close", () => { if (!res.writableEnded) upstream.destroy(); });
    req.pipe(upstream);
  });
  return gateway;
}
