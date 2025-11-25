// Persistent session store backed by a small JSON file under .voltagent/
// This is a lightweight persistent fallback for `lastPatientId` between restarts.
import fs from "fs";
import path from "path";

const STORE_DIR = path.join(process.cwd(), ".voltagent");
const STORE_FILE = path.join(STORE_DIR, "session.json");

interface SessionState {
  lastPatientId?: string;
}

let state: SessionState = {};

function ensureStoreDir() {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
}

function loadState() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      state = JSON.parse(raw || "{}");
    } else {
      state = {};
    }
  } catch (err) {
    // If parsing fails, reset to empty state but don't crash the app
    console.warn("Warning: failed to load session state, resetting:", err);
    state = {};
  }
}

function saveState() {
  try {
    ensureStoreDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing session state:", err);
  }
}

// Initialize from disk at import time
loadState();

export function setLastPatientId(id: string | undefined) {
  if (id) {
    state.lastPatientId = id;
    saveState();
  }
}

export function getLastPatientId(): string | undefined {
  // reload to pick up changes if another process modified file
  loadState();
  return state.lastPatientId;
}
