import axios from "axios";

export async function emitSocketEvent(
  event: string,
  userId?: string,
  data?: unknown,
  room?: string
) {
  const socketServerUrl =
    process.env.SOCKET_SERVER_URL || process.env.NEXT_PUBLIC_SOCKET_URL;
  if (!socketServerUrl) return;

  try {
    const internalSecret = process.env.SOCKET_INTERNAL_SECRET;
    await axios.post(
      `${socketServerUrl.replace(/\/$/, "")}/emit`,
      { event, userId, room, data },
      {
        timeout: 4000,
        headers: internalSecret
          ? { "x-internal-secret": internalSecret }
          : undefined,
      }
    );
  } catch (error) {
    console.warn(`Socket bridge emit failed for event "${event}":`, error);
  }
}
