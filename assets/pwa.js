if ("serviceWorker" in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  const register = () => navigator.serviceWorker.register(new URL("../sw.js", import.meta.url), {updateViaCache: "none"});
  register().then(async registration => {
    registration.update().catch(() => {});
    await navigator.serviceWorker.ready;
    const worker = registration.active;
    if (!worker) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = ({data}) => {
      if (data === "offline-ready") {
        for (const status of document.querySelectorAll("[data-offline-status]")) {
          status.textContent = "Manual checks and buyer listings are available offline.";
          status.hidden = false;
        }
      }
      channel.port1.close();
    };
    worker.postMessage("offline-status", [channel.port2]);
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // A first install can take over without interrupting a selected photo.
    if (!hadController || document.querySelector("#photo-preview[src]")) return;
    try {
      if (sessionStorage.getItem("scrapsight-sw-reloaded") === "1") return;
      sessionStorage.setItem("scrapsight-sw-reloaded", "1");
    } catch {
      return;
    }
    location.reload();
  });
}
