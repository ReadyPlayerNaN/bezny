import { demoEditorialUser, demoPassword } from "./editorial-auth-contract.js";
import type { EditorialUser } from "./editorial-auth-contract.js";
import type {
  EditorialBackendEvent,
  EditorialSession,
} from "./editorial-backend-protocol.js";
import type {
  EditorialSessionStorage,
  StoredEditorialSession,
} from "./editorial-session-storage.js";

const sessionLifetime = 8 * 60 * 60 * 1000;
const maxSessions = 128;

export const createBackendSessions = (
  publish: (event: EditorialBackendEvent) => void,
  storage?: EditorialSessionStorage
) => {
  let sessions = new Map<string, StoredEditorialSession>();
  let pendingEvents: EditorialBackendEvent[] = [];
  let queue = Promise.resolve();
  let initialized = false;
  let persistence = storage;
  const run = async <T>(operation: () => T): Promise<T> => {
    const previousOperation = queue;
    const nextOperation = Promise.withResolvers<undefined>();
    queue = nextOperation.promise;
    try {
      await previousOperation;
      if (!initialized) {
        try {
          const saved = await persistence?.load();
          sessions = new Map(saved?.map((session) => [session.token, session]));
        } catch (error) {
          if (
            !(error instanceof DOMException) ||
            !["SecurityError", "NotAllowedError"].includes(error.name)
          ) {
            throw error;
          }
          persistence = undefined;
        }
        initialized = true;
      }
      const previous = sessions;
      sessions = new Map(previous);
      pendingEvents = [];
      try {
        const result = operation();
        const changed =
          sessions.size !== previous.size ||
          [...sessions].some(
            ([token, session]) => previous.get(token) !== session
          );
        if (changed) {
          await persistence?.save([...sessions.values()]);
        }
        for (const event of pendingEvents) {
          publish(event);
        }
        return result;
      } catch (error) {
        sessions = previous;
        throw error;
      } finally {
        pendingEvents = [];
      }
    } finally {
      nextOperation.resolve(undefined); // oxlint-disable-line unicorn/no-useless-undefined -- The typed resolver requires an argument.
    }
  };
  const remove = (token: string | null) => {
    if (token && sessions.delete(token)) {
      pendingEvents.push({ session: null, token, type: "session" });
    }
  };
  const restore = (token: string | null): EditorialSession | null => {
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      return null;
    }
    if (session.expiresAt <= Date.now()) {
      remove(token);
      return null;
    }
    return { token: session.token, user: { ...session.user } };
  };
  const signIn = (
    user: EditorialUser,
    previous: string | null
  ): EditorialSession => {
    for (const token of sessions.keys()) {
      restore(token);
    }
    remove(previous);
    if (sessions.size >= maxSessions) {
      throw new Error("The simulated backend session limit has been reached.");
    }
    const session = { token: crypto.randomUUID(), user };
    sessions.set(session.token, {
      ...session,
      expiresAt: Date.now() + sessionLifetime,
    });
    return session;
  };
  return {
    logout: (token: string | null) => run(() => remove(token)),
    restore: (token: string | null) => run(() => restore(token)),
    signIn: (email: string, password: string, previous: string | null) => {
      if (
        email.trim().toLowerCase() !== demoEditorialUser.email ||
        password !== demoPassword
      ) {
        throw new Error("Invalid demo credentials");
      }
      return run(() => signIn({ ...demoEditorialUser }, previous));
    },
    signInSocial: (provider: "google" | "github", previous: string | null) =>
      run(() =>
        signIn(
          {
            email: `${provider}@example.com`,
            name: `${provider === "google" ? "Google" : "GitHub"} Editor`,
            provider,
          },
          previous
        )
      ),
    update: (
      token: string | null,
      values: Pick<EditorialUser, "email" | "name">
    ) =>
      run(() => {
        const session = restore(token);
        if (!session) {
          throw new Error("Invalid or expired simulated session");
        }
        const updated = {
          ...session,
          user: { ...session.user, email: values.email, name: values.name },
        };
        const existing = sessions.get(session.token);
        if (!existing) {
          throw new Error("Invalid or expired simulated session");
        }
        sessions.set(session.token, {
          ...updated,
          expiresAt: existing.expiresAt,
        });
        pendingEvents.push({
          session: updated,
          token: session.token,
          type: "session",
        });
        return updated;
      }),
  };
};
