if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).then(async registration => {
    await navigator.serviceWorker.ready;
    const worker = registration.active;
    if (!worker) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = ({data}) => {
      if (data === "offline-ready") {
        for (const status of document.querySelectorAll("[data-offline-status]")) {
          status.textContent = "Works offline after first load";
          status.hidden = false;
        }
      }
      channel.port1.close();
    };
    worker.postMessage("offline-status", [channel.port2]);
  }).catch(() => {});
}
