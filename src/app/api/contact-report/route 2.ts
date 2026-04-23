import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";
import { getUser } from "@/lib/users";
import {
    CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES,
    CONTACT_ATTACHMENT_MAX_COUNT,
    CONTACT_EMAIL_SUBJECT_PREFIX,
    CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES,
    CONTACT_FORM_ATTACHMENTS_FIELD,
    CONTACT_FORM_LANGUAGE_FIELD,
    CONTACT_FORM_MESSAGE_FIELD,
    CONTACT_FORM_TOPIC_FIELD,
} from "@/lib/contact";

export const runtime = "nodejs";

const SMTP_TRUE_VALUES = new Set(["1", "true", "yes"]);

type MailConfiguration = {
    contactEmail: string;
    fromEmail: string;
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
};

function getRequiredEnvValue(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

function getMailConfiguration(): MailConfiguration {
    const portValue = Number.parseInt(getRequiredEnvValue("SMTP_PORT"), 10);
    if (Number.isNaN(portValue)) {
        throw new Error("SMTP_PORT must be a valid number");
    }

    const smtpUser = getRequiredEnvValue("SMTP_USER");

    return {
        contactEmail: getRequiredEnvValue("CONTACT_EMAIL"),
        fromEmail: (process.env.SMTP_FROM || smtpUser).trim(),
        host: getRequiredEnvValue("SMTP_HOST"),
        port: portValue,
        secure: SMTP_TRUE_VALUES.has((process.env.SMTP_SECURE || "").trim().toLowerCase()),
        user: smtpUser,
        pass: getRequiredEnvValue("SMTP_PASS"),
    };
}

function sanitizeTextValue(value: FormDataEntryValue | null): string {
    return typeof value === "string" ? value.trim() : "";
}

function sanitizeSubjectTopic(value: string): string {
    return value.replace(/[\r\n]+/g, " ").trim();
}

function isAcceptedAttachmentType(file: File): boolean {
    return CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES.includes(file.type as typeof CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES[number]);
}

async function getAttachmentBuffers(attachments: File[]): Promise<{ filename: string; content: Buffer; contentType: string }[]> {
    const entries = await Promise.all(attachments.map(async (attachment) => ({
        filename: attachment.name,
        content: Buffer.from(await attachment.arrayBuffer()),
        contentType: attachment.type,
    })));

    return entries;
}

function buildEmailBody(params: {
    message: string;
    userId: string;
    username: string | null;
    authEmail: string | null;
    language: string;
    isAnonymous: boolean;
    timestamp: string;
}) {
    const { message, userId, username, authEmail, language, isAnonymous, timestamp } = params;

    return [
        message,
        "",
        "---",
        `Reporter UID: ${userId}`,
        `Reporter username: ${username || "Unknown"}`,
        `Reporter email: ${authEmail || "Unknown"}`,
        `Current language: ${language || "Unknown"}`,
        `Anonymous session: ${isAnonymous ? "Yes" : "No"}`,
        `Sent at: ${timestamp}`,
    ].join("\n");
}

export async function POST(request: NextRequest) {
    try {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const formData = await request.formData();
        const topic = sanitizeSubjectTopic(sanitizeTextValue(formData.get(CONTACT_FORM_TOPIC_FIELD)));
        const message = sanitizeTextValue(formData.get(CONTACT_FORM_MESSAGE_FIELD));
        const language = sanitizeTextValue(formData.get(CONTACT_FORM_LANGUAGE_FIELD));
        const attachments = formData
            .getAll(CONTACT_FORM_ATTACHMENTS_FIELD)
            .filter((entry): entry is File => entry instanceof File);

        if (!topic) {
            return NextResponse.json({ error: "A contact topic is required." }, { status: 400 });
        }

        if (!message) {
            return NextResponse.json({ error: "A contact message is required." }, { status: 400 });
        }

        if (attachments.length > CONTACT_ATTACHMENT_MAX_COUNT) {
            return NextResponse.json({ error: `You can add up to ${CONTACT_ATTACHMENT_MAX_COUNT} images.` }, { status: 400 });
        }

        if (attachments.some((attachment) => !isAcceptedAttachmentType(attachment))) {
            return NextResponse.json({ error: "Only PNG, JPG, GIF, and WebP images are allowed." }, { status: 400 });
        }

        const totalAttachmentSize = attachments.reduce((totalSize, attachment) => totalSize + attachment.size, 0);
        if (totalAttachmentSize > CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES) {
            return NextResponse.json({ error: "Attachments are still too large to send by email. Remove some images or use smaller ones." }, { status: 413 });
        }

        const mailConfiguration = getMailConfiguration();
        const reporter = await getUser(authResult.userId);
        const emailBody = buildEmailBody({
            message,
            userId: authResult.userId,
            username: reporter?.username || null,
            authEmail: authResult.email,
            language,
            isAnonymous: authResult.isAnonymous,
            timestamp: new Date().toISOString(),
        });

        const transporter = nodemailer.createTransport({
            host: mailConfiguration.host,
            port: mailConfiguration.port,
            secure: mailConfiguration.secure,
            auth: {
                user: mailConfiguration.user,
                pass: mailConfiguration.pass,
            },
        });

        await transporter.sendMail({
            to: mailConfiguration.contactEmail,
            from: mailConfiguration.fromEmail,
            replyTo: authResult.email || undefined,
            subject: `${CONTACT_EMAIL_SUBJECT_PREFIX} ${topic}`,
            text: emailBody,
            attachments: await getAttachmentBuffers(attachments),
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to send contact email:", error);

        if (error instanceof Error && error.message.startsWith("Missing required environment variable")) {
            return NextResponse.json({ error: "Contact email delivery is not configured." }, { status: 500 });
        }

        return NextResponse.json({ error: "Failed to send your report." }, { status: 500 });
    }
}
