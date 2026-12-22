import { describe, expect, it } from 'vitest';
import { LOCAL_PHONE_PATTERN, formatPhone, isValidPhone, normalisePhone } from './phone';

const bookingPattern = new RegExp(`^(?:${LOCAL_PHONE_PATTERN})$`);

describe('phone numbers', () => {
	it('normalises the usual ways people write a number', () => {
		expect(normalisePhone('0803 123 4567')).toBe('08031234567');
		expect(normalisePhone('+234 803 123 4567')).toBe('08031234567');
		expect(normalisePhone('2348031234567')).toBe('08031234567');
		expect(normalisePhone('0803-123-4567')).toBe('08031234567');
	});

	it('accepts Nigerian mobile numbers only', () => {
		expect(isValidPhone('08031234567')).toBe(true);
		expect(isValidPhone('+2349061234567')).toBe(true);
		expect(isValidPhone('0803123456')).toBe(false);
		expect(isValidPhone('01234567890')).toBe(false);
	});

	it('accepts a country-code number with spaces in the booking form', () => {
		expect(bookingPattern.test('+234 803 555 0199')).toBe(true);
		expect(normalisePhone('+234 803 555 0199')).toBe('08035550199');
		expect(isValidPhone('+234 803 555 0199')).toBe(true);
	});

	it('accepts a local number with spaces in the booking form', () => {
		expect(bookingPattern.test('0803 555 0199')).toBe(true);
		expect(normalisePhone('0803 555 0199')).toBe('08035550199');
		expect(isValidPhone('0803 555 0199')).toBe(true);
	});

	it('still rejects truncated and non-mobile numbers in the booking form', () => {
		expect(bookingPattern.test('0803 555 019')).toBe(false);
		expect(bookingPattern.test('0123 555 0199')).toBe(false);
	});

	it('formats for display', () => {
		expect(formatPhone('08031234567')).toBe('0803 123 4567');
	});
});
