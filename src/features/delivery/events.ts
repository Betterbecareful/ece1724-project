import { Client, type PoolClient } from "pg";
import { connectionConfig } from "../../db/pool";
import type { CollaborationStatus } from "./workflow";

const channel = "delivery_events";

export type DeliveryEvent = {
  collaborationId: string;
  kind: "opened" | "submitted" | "changes_requested" | "approved";
  status: CollaborationStatus;
  /** The submission version the event is about; absent when a collaboration opens. */
  version?: number;
  /** The participant whose write caused the event. */
  actorId: string;
};

type Listener = (event: DeliveryEvent) => void;

/**
 * Queue a change notification inside the transaction that made the change.
 * PostgreSQL delivers it only if the transaction commits, so a rolled-back write never reaches a browser.
 * @param tx - The open transaction writing the collaboration change.
 * @param event - What changed, for live workspace and queue updates.
 * @returns Completion after the notification is queued.
 * @throws If the database rejects the notification, which rolls back the caller's write.
 */
export async function notifyDeliveryEvent(
  tx: PoolClient,
  event: DeliveryEvent,
) {
  await tx.query("SELECT pg_notify($1, $2)", [channel, JSON.stringify(event)]);
}

const state = globalThis as typeof globalThis & {
  launchBridgeDeliveryEvents?: {
    listeners: Set<Listener>;
    client: Promise<Client> | null;
  };
};
const hub = (state.launchBridgeDeliveryEvents ??= {
  listeners: new Set(),
  client: null,
});

/** One shared LISTEN connection per server process, reopened after a connection failure. */
function connect() {
  hub.client ??= (async () => {
    const client = new Client(connectionConfig());
    const reset = () => {
      hub.client = null;
      client.end().catch(() => {});
      if (hub.listeners.size) setTimeout(() => void connect(), 1000);
    };
    client.on("error", reset);
    client.on("notification", (message) => {
      if (message.channel !== channel || !message.payload) return;
      const event = JSON.parse(message.payload) as DeliveryEvent;
      for (const listener of hub.listeners) listener(event);
    });
    try {
      await client.connect();
      await client.query(`LISTEN ${channel}`);
    } catch (error) {
      reset();
      throw error;
    }
    return client;
  })();
  return hub.client;
}

/**
 * Receive committed delivery changes for every collaboration. Callers filter by participant access.
 * @param listener - Called once per committed submission, review, or newly opened collaboration.
 * @returns A promise for an unsubscribe function, resolved once the server is listening.
 * @throws If the listening connection cannot be opened.
 */
export async function subscribeToDeliveryEvents(listener: Listener) {
  hub.listeners.add(listener);
  try {
    await connect();
  } catch (error) {
    hub.listeners.delete(listener);
    throw error;
  }
  return () => {
    hub.listeners.delete(listener);
  };
}

/** Close the shared listening connection, for test teardown and shutdown. */
export async function closeDeliveryEvents() {
  hub.listeners.clear();
  const client = hub.client;
  hub.client = null;
  if (client) await (await client).end();
}
