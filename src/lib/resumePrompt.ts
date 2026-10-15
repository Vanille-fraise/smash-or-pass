// A deck touched within the last day resumes straight away when the
// "Create deck" pill is pressed from another page: recent editing makes the
// intent obvious, so the resume question is only worth asking about stale
// decks. The owned-summary updatedAt is the newer of the list's own writes
// and its newest card, i.e. any edit to the deck.
export const RESUME_PROMPT_STALE_MS = 24 * 60 * 60 * 1000;

export function isStaleForResume(updatedAt: string | undefined, now: number = Date.now()): boolean {
  return now - new Date(updatedAt ?? 0).getTime() > RESUME_PROMPT_STALE_MS;
}
