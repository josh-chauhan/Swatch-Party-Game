import { useState } from "react";
import type { FormEvent } from "react";

/** Asks for a name, then runs onSubmit and shows its error if it fails. */
export function NameForm({ button, onSubmit }: { button: string; onSubmit: (name: string) => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    setBusy(true);
    setError("");
    try {
      await onSubmit(name);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <label>
        Your name
        <input name="name" required maxLength={20} pattern=".*\S.*" title="Enter a name" autoComplete="nickname" />
      </label>
      <button disabled={busy}>{button}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
