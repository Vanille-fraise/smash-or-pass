// Client-safe pagination constants shared by the home page and the
// /api/smash-lists repository queries. Keep this module free of server-only
// imports so "use client" components can reference the same page size.
export const PUBLIC_LISTS_PAGE_SIZE = 20;
