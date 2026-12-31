import type { EditorialSession } from "./editorial-backend-protocol.js";

export type StoredEditorialSession = EditorialSession & { expiresAt: number };

export interface EditorialSessionSnapshot {
  activeToken: string | null;
  sessions: StoredEditorialSession[];
}

export interface EditorialSessionStorage {
  load: () => Promise<
    EditorialSessionSnapshot | StoredEditorialSession[] | undefined
  >;
  save: (snapshot: EditorialSessionSnapshot) => Promise<void>;
}

const databaseName = "bezny-demo-auth";
const storeName = "sessions";
const snapshotKey = "active";

const openSessionDatabase = async () => {
  const { promise, resolve, reject } = Promise.withResolvers<IDBDatabase>();
  const request = indexedDB.open(databaseName, 1);
  request.addEventListener(
    "upgradeneeded",
    () => {
      request.result.createObjectStore(storeName);
    },
    { once: true }
  );
  request.addEventListener("success", () => resolve(request.result), {
    once: true,
  });
  request.addEventListener("error", () => reject(request.error), {
    once: true,
  });
  return await promise;
};

const committed = async (transaction: IDBTransaction) => {
  const { promise, resolve, reject } = Promise.withResolvers<boolean>();
  transaction.addEventListener("complete", () => resolve(true), { once: true });
  transaction.addEventListener(
    "abort",
    () =>
      reject(
        transaction.error ?? new Error("Session storage transaction aborted")
      ),
    { once: true }
  );
  await promise;
};

export const createEditorialSessionStorage = (): EditorialSessionStorage => {
  let database: Promise<IDBDatabase> | undefined;
  const open = () => (database ??= openSessionDatabase());
  return {
    load: async () => {
      // open() creates the DB and starts a schema upgrade even for a read.
      // A fresh profile cannot have a persisted session to load.
      if (!database && typeof indexedDB.databases === "function") {
        const databases = await indexedDB.databases();
        if (!databases.some(({ name }) => name === databaseName)) {
          return;
        }
      }
      const connection = await open();
      const transaction = connection.transaction(storeName);
      const request = transaction.objectStore(storeName).get(snapshotKey);
      await committed(transaction);
      return request.result;
    },
    save: async (snapshot) => {
      const connection = await open();
      const transaction = connection.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put(snapshot, snapshotKey);
      await committed(transaction);
    },
  };
};
