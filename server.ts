const { createServer } = require("node:http");
const { setServers } = require("node:dns");

// Keep the local Windows DNS workaround away from Vercel and other platforms.
if (process.platform === "win32") {
  setServers(["8.8.8.8", "8.8.4.4"]);
}

let appPromise;
function getApp() {
  appPromise ??= import("./finovix-backend.mjs").then(({ initializeFinovix }) => initializeFinovix());
  return appPromise;
}

const server = createServer(async (req, res) => {
  try {
    const app = await getApp();
    await app.handler(req, res);
  } catch (error) {
    console.error("FINOVIX initialization failed:", error?.message || error);
    if (res.headersSent) return res.destroy();
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    const message = process.env.MONGODB_URI?.trim()
      ? "FINOVIX could not connect to MongoDB. Check MONGODB_URI and Atlas Network Access in Vercel."
      : "FINOVIX is not configured. Add MONGODB_URI to the Vercel project environment variables and redeploy.";
    res.end(message);
  }
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
server.listen(port, host, () => console.log(`FINOVIX listening on ${host}:${port}`));

async function shutdown() {
  server.close(async () => {
    try {
      const app = await getApp();
      await app.close();
    } catch {
      // Initialization may not have completed yet.
    }
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
