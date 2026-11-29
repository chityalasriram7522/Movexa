import axios from "axios";

export async function emitSocketEvent(
  event: string,
  userId: string,
  data: unknown
) {
  const socketServerUrl =
    process.env.SOCKET_SERVER_URL || process.env.NEXT_PUBLIC_SOCKET_URL;
  if (!socketServerUrl) return;

  try {
    await axios.post(
      `${socketServerUrl.replace(/\/$/, "")}/emit`,
      { event, userId, data },
      { timeout: 4000 }
    );
  } catch (error) {
    console.warn(`Socket bridge emit failed for event "${event}":`, error);
  }
}
