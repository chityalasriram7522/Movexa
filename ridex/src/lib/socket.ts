"use client";

import { io, Socket } from "socket.io-client";

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";
    socketInstance = io(url, {
      transports: ["websocket", "polling"],
      autoConnect: true,
    });
  }
  return socketInstance;
}
