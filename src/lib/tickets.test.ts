import { describe, it, expect, beforeEach } from 'vitest';
import { seedDemoData } from '$lib/server/seed';
import { getDb } from '$lib/server/db';
import { listTickets, issueTicket, markNoShow, callNext } from '$lib/server/queue';
import { waitingTickets } from '$lib/tickets';
import { addDays, clinicInstant, clinicToday } from '$lib/time';
import type { Ticket } from '$lib/types';

describe('waitingTickets', () => {
	beforeEach(() => {
		seedDemoData(getDb());
	});

	it('counts only the tickets shown in the Waiting list', () => {
		const tickets = listTickets(clinicToday());
		const waiting = waitingTickets(tickets);
		expect(waiting).toHaveLength(3);
		expect(waiting.map((t: Ticket) => t.number)).toEqual([7, 8, 9]);
	});

	it('orders double-digit ticket numbers by waiting time, not by code', () => {
		issueTicket({ patientName: 'Ayo Ten', phone: '08031234599', reason: 'Check-up' });
		issueTicket({ patientName: 'Bola Eleven', phone: '08031234598', reason: 'Check-up' });
		issueTicket({ patientName: 'Chidi Twelve', phone: '08031234597', reason: 'Check-up' });

		const waiting = waitingTickets(listTickets(clinicToday()));
		expect(waiting.map((t: Ticket) => t.code)).toEqual(['A7', 'A8', 'A9', 'A10', 'A11', 'A12']);
	});

	it('keeps a longer-waiting ticket above a newer double-digit ticket', () => {
		const makeTicket = (id: number, number: number, code: string, issuedAt: string): Ticket => ({
			id,
			day: clinicToday(),
			number,
			code,
			patientName: `Patient ${code}`,
			phone: '08031234599',
			reason: 'Check-up',
			status: 'waiting',
			doctorId: null,
			doctorName: null,
			issuedAt,
			calledAt: null,
			finishedAt: null,
			estWaitMinutes: 0
		});
		const older = makeTicket(1, 7, 'A7', '2026-01-01T09:00:00.000Z');
		const newer = makeTicket(2, 10, 'A10', '2026-01-01T09:05:00.000Z');

		expect(waitingTickets([newer, older]).map((t: Ticket) => t.code)).toEqual(['A7', 'A10']);
	});

	it('calls the longest-waiting ticket when double-digit numbers are waiting', () => {
		issueTicket({ patientName: 'Ayo Ten', phone: '08031234599', reason: 'Check-up' });
		issueTicket({ patientName: 'Bola Eleven', phone: '08031234598', reason: 'Check-up' });
		issueTicket({ patientName: 'Chidi Twelve', phone: '08031234597', reason: 'Check-up' });

		callNext(2);

		const called = listTickets(clinicToday()).find((t: Ticket) => t.status === 'serving' && t.doctorId === 2);
		expect(called?.code).toBe('A7');
	});

	it('returns an empty list after all waiting tickets are marked as no-shows', () => {
		const tickets = listTickets(clinicToday());
		const waiting = waitingTickets(tickets);
		for (const ticket of waiting) {
			markNoShow(ticket.id);
		}
		const updatedTickets = listTickets(clinicToday());
		const updatedWaiting = waitingTickets(updatedTickets);
		expect(updatedWaiting).toHaveLength(0);
	});
});

describe('listTickets across days', () => {
	beforeEach(() => {
		seedDemoData(getDb());
	});

	it("returns yesterday's tickets separately from today's and continues numbering from them", () => {
		const today = clinicToday();
		const yesterday = addDays(today, -1);
		const todaysBefore = listTickets(today);
		const highestToday = Math.max(...todaysBefore.map((t: Ticket) => t.number));

		const yesterdayTicket = issueTicket(
			{ patientName: 'Bisi Yesterday', phone: '08031234599', reason: 'Check-up' },
			clinicInstant(yesterday, '09:00')
		);

		const yesterdays = listTickets(yesterday);
		const todaysAfter = listTickets(today);

		expect(yesterdays.map((t: Ticket) => t.id)).toContain(yesterdayTicket.id);
		expect(todaysAfter.map((t: Ticket) => t.id)).not.toContain(yesterdayTicket.id);
		expect(yesterdayTicket.number).toBeGreaterThan(highestToday);
	});
});
