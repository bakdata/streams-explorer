import { useEffect, useState } from "react";
import type { AppState, AppStatus } from "./model";
import { getStatus } from "./model";

export function useAppStatuses(): ReadonlyMap<string, AppStatus> {
  const [statuses, setStatuses] = useState<ReadonlyMap<string, AppStatus>>(
    () => new Map()
  );

  useEffect(() => {
    const { protocol, host } = window.location;
    const socket = new WebSocket(
      `${protocol === "https:" ? "wss:" : "ws:"}//${host}/api/graph/ws`
    );
    socket.onmessage = ({ data }) => {
      const state = JSON.parse(data) as AppState;
      setStatuses((previous) =>
        new Map(previous).set(state.id, getStatus(state))
      );
    };
    return () => {
      socket.onmessage = null;
      socket.close();
    };
  }, []);

  return statuses;
}
