import type { Server } from "node:http";

export function createLanServer(options: {
  distDir: string;
  dataDir: string;
  joinBaseUrl: string | (() => string);
  pin?: string;
  localHostAccess?: boolean;
}): {
  server: Server;
  pin: string;
  databaseFile: string;
  close(): Promise<void>;
};
