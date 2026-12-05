import { prisma } from "./prisma";

export async function writeAudit(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
) {
  await prisma.auditLog.create({
    data: { actorId, action, entityType, entityId, summary },
  });
}

export async function notifyUser(userId: string, title: string, body: string, href = "") {
  await prisma.notification.create({
    data: { userId, title, body, href },
  });
}
