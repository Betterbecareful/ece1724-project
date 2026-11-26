import { getActor } from "@/platform/auth/server";
import { requireCollaborationParticipant } from "@/features/delivery/collaborations";
import {
  subscribeToDeliveryEvents,
  type DeliveryEvent,
} from "@/features/delivery/events";

/**
 * Server-Sent Events stream of committed delivery changes visible to the signed-in user.
 * @param request - Carries the session cookie; the stream ends when the browser disconnects.
 * @returns `text/event-stream` with `delivery` events for collaborations the viewer participates in, `401` without a session, or `503` if live updates are unavailable.
 */
export async function GET(request: Request) {
  const actor = await getActor(request.headers);
  if (!actor)
    return new Response("Sign in to receive updates.", { status: 401 });

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          cleanup();
        }
      };
      const onEvent = async (event: DeliveryEvent) => {
        // Every event is checked against stored membership, so outsiders never learn about it.
        const access = await requireCollaborationParticipant(
          actor,
          event.collaborationId,
        ).catch(() => null);
        if (!access) return;
        const { actorId, ...visible } = event;
        send(
          "event: delivery\ndata: " +
            JSON.stringify({ ...visible, self: actorId === actor.userId }) +
            "\n\n",
        );
      };
      let unsubscribe: () => void;
      try {
        unsubscribe = await subscribeToDeliveryEvents((event) => {
          void onEvent(event);
        });
      } catch {
        send("event: unavailable\ndata: {}\n\n");
        controller.close();
        return;
      }
      // Comment lines keep proxies from closing an idle connection.
      const heartbeat = setInterval(() => send(": keep-alive\n\n"), 25_000);
      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener("abort", () => cleanup());
      if (request.signal.aborted) return cleanup();
      send("retry: 3000\nevent: ready\ndata: {}\n\n");
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
