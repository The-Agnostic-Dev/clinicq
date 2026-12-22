import type { Ticket } from './types';

/** Display order for queue boards: longest-waiting first, then by ticket number. */
export function byCode(a: Ticket, b: Ticket): number {
	const byIssuedAt = a.issuedAt.localeCompare(b.issuedAt);
	return byIssuedAt !== 0 ? byIssuedAt : a.number - b.number;
}

export function waitingTickets(tickets: Ticket[]): Ticket[] {
	return tickets.filter((t) => t.status === 'waiting').toSorted(byCode);
}

export function waitingSince(ticket: Ticket, now = Date.now()): number {
	return Math.max(0, Math.round((now - new Date(ticket.issuedAt).getTime()) / 60000));
}
