import { createApp } from "vue";
import "virtual:uno.css";
import "@quirekit/ai-chat/styles.css";
import App from "./preview.vue";
createApp(App).mount("#app");

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/board-worker.js").catch(() => { /* Restricted browsers can still use the online editor. */ });
}
