// Key-value storage on the phone, backed by SQLite (no 6 MB cap).
// The web version is in storage.web.ts.
import Storage from "expo-sqlite/kv-store";

export const storage = {
  getItem: (key: string): Promise<string | null> => Storage.getItem(key),
  setItem: (key: string, value: string): Promise<void> => Storage.setItem(key, value),
  removeItem: async (key: string): Promise<void> => {
    await Storage.removeItem(key);
  },
};
