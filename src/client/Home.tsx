import type { FormEvent } from "react";
import { CODE_LENGTH } from "../shared/protocol.ts";
import { post } from "./api.ts";
import { HueStrip } from "./Brand.tsx";
import { NameForm } from "./NameForm.tsx";

export function Home() {
  async function create(name: string) {
    const { code } = await post<{ code: string }>("/api/rooms", { name });
    location.assign(`/play/${code}`);
  }

  function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code"));
    location.assign(`/play/${code.toUpperCase()}`);
  }

  return (
    <>
      <HueStrip row={3} />
      <h1 className="wordmark">
        Color Me <span className="brain">Think</span>
      </h1>
      <p>A color guessing game for 4 to 8 people. Start a voice call together, then open a room.</p>
      <section>
        <h2>Join a room</h2>
        <form onSubmit={join}>
          <label>
            Room code
            <input
              name="code"
              className="code"
              required
              maxLength={CODE_LENGTH}
              pattern={`[A-Za-z0-9]{${CODE_LENGTH}}`}
              title={`${CODE_LENGTH} letters and numbers`}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </label>
          <button>Continue</button>
        </form>
      </section>
      <section>
        <h2>Create a room</h2>
        <NameForm button="Create room" onSubmit={create} />
      </section>
      <HueStrip row={12} />
    </>
  );
}
