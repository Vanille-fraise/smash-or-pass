import { type ImageVariant } from "./imageProcessing";

export const CONTACT_EMAIL_SUBJECT_PREFIX = "[smashmaker - contact]";

export const CONTACT_FORM_TOPIC_FIELD = "topic";
export const CONTACT_FORM_MESSAGE_FIELD = "message";
export const CONTACT_FORM_LANGUAGE_FIELD = "language";
export const CONTACT_FORM_ATTACHMENTS_FIELD = "attachments";

export const CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
] as const;

export const CONTACT_ATTACHMENT_ACCEPT_ATTRIBUTE = CONTACT_ATTACHMENT_ACCEPTED_MIME_TYPES.join(",");
export const CONTACT_ATTACHMENT_MAX_COUNT = 5;
export const CONTACT_ATTACHMENT_MAX_FILE_SIZE_KB = 1200;
export const CONTACT_ATTACHMENT_MAX_WIDTH_PX = 1600;
export const CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES = 8 * 1024 * 1024;

export const CONTACT_ATTACHMENT_VARIANT: ImageVariant = "default";

export const CONTACT_MODAL_SIZE = "wide" as const;
