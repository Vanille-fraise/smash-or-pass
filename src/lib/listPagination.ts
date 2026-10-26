// Client-safe pagination constants shared by the home page and the
// /api/smash-lists repository queries. Keep this module free of server-only
// imports so "use client" components can reference the same page size.
export const PUBLIC_LISTS_PAGE_SIZE = 20;
// Pin infinite scrolling to the same viewer (or public ordering) as the server batch.
export const FEED_VIEWER_PARAM = 'viewer';
export const FEED_VIEWER_CHANGED_STATUS = 409;
