const { setServers } = require("node:dns");

if (process.platform === "win32") {
  setServers(["8.8.8.8", "8.8.4.4"]);
}

void import("./finovix-backend.mjs")
  .then(({ start }) => start())
  .catch((error) => {
    console.error("FINOVIX startup failed:", error?.message || error);
    process.exitCode = 1;
  });