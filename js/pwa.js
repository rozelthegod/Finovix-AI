{
  let installPrompt;
  const root = document.documentElement;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    root.classList.add("can-install-finovix");
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = undefined;
    root.classList.remove("can-install-finovix");
  });
  document.addEventListener("click", async (event) => {
    if (!event.target.closest("#install-finovix") || !installPrompt) return;
    const prompt = installPrompt;
    installPrompt = undefined;
    root.classList.remove("can-install-finovix");
    try {
      await prompt.prompt();
    } catch {
      // The browser menu remains available if the prompt could not open.
    }
  });
  if (window.isSecureContext && location.protocol !== "file:" && "serviceWorker" in navigator) {
    const worker = navigator.serviceWorker;
    const showOfflineReady = () => root.classList.toggle("finovix-offline-ready", Boolean(worker.controller));
    worker.addEventListener("controllerchange", showOfflineReady);
    showOfflineReady();
    worker.register("sw.js", { updateViaCache: "none" }).catch((error) => {
      console.warn("FINOVIX could not set up offline access.", error);
    });
  }
}
