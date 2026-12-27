import { post } from "./api.ts";
import { play } from "./audio.ts";
import { Game } from "./Game.tsx";
import { Lobby } from "./Lobby.tsx";
import { NameForm } from "./NameForm.tsx";
import { useRoom } from "./useRoom.ts";

export function Room({ code }: { code: string }) {
  const { status, view, notice, send, reconnect } = useRoom(code);

  if (status === "missing") {
    return (
      <>
        <h1>Room not found</h1>
        <p>There is no room with the code {code}. It may have ended.</p>
        <a href="/">Back to start</a>
      </>
    );
  }

  if (status === "not-joined") {
    return (
      <>
        <h1>Join room {code}</h1>
        {notice && <p role="status">{notice}</p>}
        <NameForm
          button="Join room"
          onSubmit={async (name) => {
            await post(`/api/rooms/${code}/join`, { name });
            play(["joinSound"]);
            reconnect();
          }}
        />
        <a href="/">Back to start</a>
      </>
    );
  }

  if (!view) return <p role="status">Connecting…</p>;

  return (
    <>
      {status === "connecting" && <p role="status">Connection lost. Reconnecting…</p>}
      {notice && <p role="alert">{notice}</p>}
      {view.game.round ? <Game view={view} send={send} /> : <Lobby view={view} send={send} />}
    </>
  );
}
