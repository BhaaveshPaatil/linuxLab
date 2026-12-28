import { useState } from "react";
import { cloud, type useProgress } from "./cloud";
import { Cloud, UserRound } from "lucide-react";

export function Account({
  account: a,
}: {
  account: ReturnType<typeof useProgress>;
}) {
  const user = a.user;
  const [email, setEmail] = useState("");
  const [name, setName] = useState(() =>
    String(
      user?.user_metadata.display_name ?? user?.user_metadata.full_name ?? "",
    ).slice(0, 50),
  );
  const [message, show] = useState("");
  const [busy, setBusy] = useState(false);
  const auth = cloud?.auth;
  async function action(
    fn: () => Promise<{ error: { message: string } | null }>,
    ok: string,
  ) {
    setBusy(true);
    show("");
    try {
      const { error } = await fn();
      show(error?.message ?? ok);
    } catch {
      show("Could not reach the account service. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const redirect = location.origin + location.pathname;
  return (
    <section className="account">
      <strong className="flex items-center gap-2">
        <UserRound size={16} />
        {user ? (user.email ?? "Learner") : "Guest workspace"}
      </strong>
      {!auth ? (
        <p>
          Progress stays in this browser. Cloud sign-in is not configured on
          this deployment.
        </p>
      ) : user ? (
        <>
          <div role="status" className="flex items-center gap-2">
            <Cloud size={15} />
            {a.status}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(
                () => auth.updateUser({ data: { display_name: name.trim() } }),
                "Profile saved.",
              );
            }}
          >
            <label>
              Display name
              <input
                value={name}
                maxLength={50}
                required
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button disabled={busy || !name.trim()}>Save profile</button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button onClick={a.sync}>Sync now</button>
            <button
              disabled={busy}
              onClick={() =>
                void action(
                  () => auth.signOut({ scope: "local" }),
                  "Signed out.",
                )
              }
            >
              Sign out
            </button>
          </div>
          <details>
            <summary>Import guest achievements</summary>
            <p>
              Add this browser’s commands, completed activities and practice
              days. Scores and time remain separate.
            </p>
            <button
              onClick={() => {
                a.importGuest();
                show("Guest achievements added.");
              }}
            >
              Import achievements
            </button>
          </details>
        </>
      ) : (
        <>
          <p>
            Sign in to sync learning progress across devices. Guest progress
            stays separate until you import it.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(
                () =>
                  auth.signInWithOtp({
                    email: email.trim(),
                    options: { emailRedirectTo: redirect },
                  }),
                "Check your inbox. Open the sign-in link in this browser.",
              );
            }}
          >
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={email}
                required
                placeholder="you@example.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button disabled={busy}>Email sign-in link</button>
          </form>
          {(["google", "github"] as const)
            .filter((p) =>
              import.meta.env.VITE_LOGIN_PROVIDERS?.split(",").includes(p),
            )
            .map((provider) => (
              <button
                key={provider}
                disabled={busy}
                onClick={() =>
                  void action(
                    () =>
                      auth.signInWithOAuth({
                        provider,
                        options: { redirectTo: redirect },
                      }),
                    "Redirecting…",
                  )
                }
              >
                Continue with {provider === "google" ? "Google" : "GitHub"}
              </button>
            ))}
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
