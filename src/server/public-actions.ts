"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { notifyUser, writeAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/auth";
import { headers } from "next/headers";
import { CONTACT_TOPICS } from "@/lib/site";
import type { ActionState } from "@/lib/action-state";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email.").max(160),
  company: z.string().trim().max(120),
  topic: z.string().refine((value) => (CONTACT_TOPICS as readonly string[]).includes(value), "Choose a topic."),
  message: z.string().trim().min(20, "Write at least 20 characters.").max(4000),
});

export async function contactAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (String(formData.get("website") || "").trim()) {
    return { success: "Message received. We will reply from the support address." };
  }
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`contact:${ip}`, 6)) return { error: "Too many messages. Wait a few minutes and try again." };
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    company: formData.get("company") || "",
    topic: formData.get("topic"),
    message: formData.get("message"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check the form and try again." };
  const message = await prisma.contactMessage.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      company: parsed.data.company,
      topic: parsed.data.topic,
      message: parsed.data.message,
    },
  });
  const admins = await prisma.user.findMany({ where: { role: { name: "ADMIN" } }, select: { id: true } });
  for (const admin of admins) {
    await notifyUser(
      admin.id,
      "New contact message",
      `${parsed.data.name} wrote about ${parsed.data.topic}.`,
      "/admin/messages",
    );
  }
  await writeAudit(null, "contact.create", "ContactMessage", message.id, `Message from ${parsed.data.email.toLowerCase()}.`);
  return { success: "Message received. We will reply from the support address." };
}
