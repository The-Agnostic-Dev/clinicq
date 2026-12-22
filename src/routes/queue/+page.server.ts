import { fail } from '@sveltejs/kit';
import { int, readPatient } from '$lib/server/forms';
import { callNext, finishTicket, issueTicket, listTickets, markNoShow } from '$lib/server/queue';
import { onDutyDoctors } from '$lib/server/roster';
import { addDays, clinicToday } from '$lib/time';
import type { Actions, Load } from '@sveltejs/kit';

const averageConsultMinutes = (doctors: ReturnType<typeof onDutyDoctors>): number => {
	if (doctors.length === 0) return 0;
	const total = doctors.reduce((sum, entry) => {
		const candidate = entry as unknown as {
			consultMinutes?: number;
			doctor?: { consultMinutes?: number };
		};
		const minutes = candidate.consultMinutes ?? candidate.doctor?.consultMinutes;
		return typeof minutes === 'number' ? sum + minutes : sum;
	}, 0);
	return total / doctors.length;
};

const recomputeWaits = (tickets: ReturnType<typeof listTickets>, minutesPerPatient: number) => {
	const waiting = tickets.filter((ticket) => ticket.status === 'waiting');
	return tickets.map((ticket) => {
		const position = waiting.indexOf(ticket);
		if (position === -1) return ticket;
		return { ...ticket, estWaitMinutes: Math.round(position * minutesPerPatient) };
	});
};

export const load: Load = () => {
	const today = clinicToday();
	const doctors = onDutyDoctors();
	const minutesPerPatient = averageConsultMinutes(doctors);
	return {
		today,
		todayTickets: recomputeWaits(listTickets(today), minutesPerPatient),
		yesterdayTickets: recomputeWaits(listTickets(addDays(today, -1)), minutesPerPatient),
		doctors
	};
};

export const actions: Actions = {
	issue: async ({ request }) => {
		const form = await request.formData();
		const patient = readPatient(form);
		if (!patient.ok) return fail(400, { error: patient.error });
		const ticket = issueTicket(patient.value);
		return { issued: { code: ticket.code, patientName: ticket.patientName, estWaitMinutes: ticket.estWaitMinutes } };
	},

	call: async ({ request }) => {
		const result = callNext(int(await request.formData(), 'doctorId'));
		if (!result.ok) return fail(409, { error: result.error });
		return { called: { code: result.ticket.code, patientName: result.ticket.patientName, doctorName: result.ticket.doctorName } };
	},

	finish: async ({ request }) => {
		const result = finishTicket(int(await request.formData(), 'id'));
		if (!result.ok) return fail(409, { error: result.error });
		return {};
	},

	noShow: async ({ request }) => {
		const result = markNoShow(int(await request.formData(), 'id'));
		if (!result.ok) return fail(409, { error: result.error });
		return {};
	}
};
