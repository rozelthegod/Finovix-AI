const { setServers } = require("node:dns");

// Windows Node.js DNS workaround
// Keep Vercel/Linux on its normal DNS resolver.
if (process.platform === "win32") {
  setServers(["8.8.8.8", "8.8.4.4"]);
}

void import("./server.mjs")
  .then(({ start }) => start())
  .catch((error) => {
    console.error("FINOVIX startup failed:", error?.message || error);
    process.exitCode = 1;
  });
