import "server-only";

import { randomUUID } from "node:crypto";

import { formatRupiah } from "@/lib/format";
import { saveSession, type Session } from "./auth";
import { errors } from "./errors";
import type { AppNotification, Transfer } from "./seed";

/** Notifikasi disimpan di sandbox; yang paling lama dibuang bila lebih dari batas ini. */
export const MAX_NOTIFICATIONS = 50;

export function listNotifications(session: Session) {
  const data = session.data.notifications;
  return { data, unreadCount: data.filter((n) => !n.read).length };
}

/** Dipanggil saat transfer berhasil (sebelum sesi disimpan oleh pemanggil). */
export function addTransferNotification(session: Session, transfer: Transfer) {
  const notification: AppNotification = {
    id: `ntf_${randomUUID()}`,
    type: "TRANSFER_OUT",
    title: "Transfer berhasil",
    message: `${formatRupiah(transfer.amount)} terkirim ke ${transfer.to.name}. Ref ${transfer.reference}.`,
    createdAt: transfer.createdAt,
    read: false,
    transferId: transfer.id,
  };
  session.data.notifications = [notification, ...session.data.notifications].slice(0, MAX_NOTIFICATIONS);
}

export async function setNotificationRead(session: Session, id: string, body: unknown): Promise<AppNotification> {
  const notification = session.data.notifications.find((n) => n.id === id);
  if (!notification) throw errors.notificationNotFound();
  const read = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof read.read !== "boolean") throw errors.validation({ read: "Wajib diisi dengan true atau false." });
  notification.read = read.read;
  await saveSession(session);
  return notification;
}

export async function markAllNotificationsRead(session: Session) {
  session.data.notifications.forEach((n) => (n.read = true));
  await saveSession(session);
  return listNotifications(session);
}
