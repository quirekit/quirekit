import { serveQuireAiPiStreams } from "./serve";
import type { QuireAiPiStreamPort } from "./types";

// The Worker's own global scope is its channel to the page.
serveQuireAiPiStreams(self as unknown as QuireAiPiStreamPort);
