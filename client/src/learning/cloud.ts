import { createClient, type User } from "@supabase/supabase-js";
import { useEffect, useState, useRef } from "react";
import { empty, key, restore, type Stats } from "./engine";
import { decode, merge, reconcile, type Row, type Snapshot } from "./progress";

const url = import.meta.env.VITE_SUPABASE_URL;
const pk = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud =
  /^https:\/\/[\w.-]+\/?$/.test(url) && pk?.startsWith("sb_publishable_")
    ? createClient(url, pk, {
        auth: { flowType: "pkce", storageKey: "linuxlab.auth" },
      })
    : null;

function guest() {
  try {
    return restore(localStorage.getItem(key), localStorage.getItem("practice"));
  } catch {
    return empty();
  }
}
function load(id?: string) {
  if (id)
    try {
      return decode(sessionStorage.getItem(key + "." + id));
    } catch {
      return decode(null);
    }
  return { stats: guest(), base: null, reset: false };
}
function dirty(s: Snapshot) {
  return (
    s.reset ||
    JSON.stringify(s.stats) !== JSON.stringify(s.base?.stats ?? empty())
  );
}
export function useProgress() {
  const [user, setUser] = useState<User>();
  const [warning, warn] = useState(false);
  const [status, setStatus] = useState("Guest");
  const [initial] = useState(() => load());
  const [stats, render] = useState(initial.stats);
  const state = useRef<Snapshot>(initial);
  const owner = useRef<string>(undefined);
  const sync = useRef<() => void>(() => {});
  function publish(next: Snapshot) {
    state.current = next;
    render(next.stats);
    try {
      if (owner.current)
        sessionStorage.setItem(key + "." + owner.current, JSON.stringify(next));
      else {
        localStorage.setItem(key, JSON.stringify(next.stats));
        localStorage.removeItem("practice");
      }
    } catch {
      warn(true);
    }
  }
  function save(value: Stats | ((s: Stats) => Stats)) {
    const old = state.current;
    const reset = typeof value !== "function";
    publish({
      ...old,
      reset: reset || old.reset,
      pending: reset ? undefined : old.pending,
      stats: reset ? value : value(old.stats),
    });
    if (owner.current && dirty(state.current)) {
      setStatus("Changes pending");
      sync.current();
    }
  }
  useEffect(() => {
    publish(state.current);
    if (!cloud) return;
    const client = cloud;
    let disposed = false;
    let version = 0;
    let timer: number | undefined;
    let busy = false;
    function schedule() {
      if (!owner.current || disposed || timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        void run();
      }, 1200);
    }
    sync.current = schedule;
    async function run() {
      const id = owner.current,
        ticket = version;
      if (!id || disposed || busy) return;
      busy = true;
      const valid = () => ticket === version && !disposed;
      try {
        const table = () => client.from("linuxlab_progress");
        const { data, error } = await table()
          .select("revision,generation,stats")
          .eq("user_id", id)
          .maybeSingle();
        if (!valid()) return;
        if (error) throw error;
        const remote: Row | null = data
          ? { ...data, stats: restore(JSON.stringify(data.stats), null) }
          : null;
        const next = reconcile(state.current, remote);
        publish(next);
        if (dirty(next)) {
          const row: Row = {
            revision: crypto.randomUUID(),
            generation:
              next.reset || !remote ? crypto.randomUUID() : remote.generation,
            stats: next.stats,
          };
          publish({ ...next, pending: row, reset: false });
          const result = await (
            remote
              ? table()
                  .update(row)
                  .eq("user_id", id)
                  .eq("revision", remote.revision)
              : table().insert({ ...row, user_id: id })
          )
            .select("revision")
            .maybeSingle();
          if (!valid()) return;
          if (
            result.error?.code === "23505" ||
            (!result.error && !result.data)
          ) {
            publish({
              ...state.current,
              pending: undefined,
              reset: next.reset || state.current.reset,
            });
            schedule();
            return;
          }
          if (result.error) throw result.error;
          const latest = state.current;
          publish({
            ...latest,
            base: row,
            pending: undefined,
          });
        }
        if (dirty(state.current)) {
          schedule();
          setStatus("Changes pending");
        } else setStatus("Synced");
      } catch {
        if (valid()) {
          setStatus("Sync paused · retry or keep this tab open");
        }
      } finally {
        if (valid()) busy = false;
      }
    }
    const { data } = client.auth.onAuthStateChange((_, session) => {
      if (disposed) return;
      const account = session?.user;
      setUser(account);
      if (account?.id === owner.current) return;
      version++;
      busy = false;
      if (owner.current && !dirty(state.current)) {
        try {
          sessionStorage.removeItem(key + "." + owner.current);
        } catch {
          warn(true);
        }
      }
      owner.current = account?.id;
      publish(load(account?.id));
      setStatus(account ? "Checking cloud…" : "Guest");
      schedule();
    });
    const refresh = () => {
      if (!document.hidden) schedule();
    };
    const poll = setInterval(refresh, 60000);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(poll);
      data.subscription.unsubscribe();
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return {
    stats,
    save,
    warning,
    user,
    status,
    sync: () => sync.current(),
    importGuest: () => {
      if (owner.current)
        save((s) => {
          const g = guest();
          return merge({ ...g, seconds: 0, answers: {} }, s);
        });
    },
  };
}
