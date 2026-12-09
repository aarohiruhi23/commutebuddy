import { describe, expect, it } from 'vitest';
import {
  validateCoordinates,
  validateEmail,
  validateFeedbackPayload,
  validatePassword,
  validateReportNote,
} from './validators';

describe('validators', () => {
  it('validates latitude and longitude bounds', () => {
    expect(validateCoordinates(22.6032, 88.3471).valid).toBe(true);
    expect(validateCoordinates(91, 88.3).valid).toBe(false);
    expect(validateCoordinates(-95, 88.3).valid).toBe(false);
    expect(validateCoordinates(22.6, 181).valid).toBe(false);
    expect(validateCoordinates(null, 88.3).valid).toBe(false);
  });

  it('accepts clean report notes and blocks URLs, phone numbers, HTML, and >200 chars', () => {
    expect(validateReportNote('Traffic slowed near Howrah Bridge approach.').valid).toBe(true);
    expect(validateReportNote('').valid).toBe(true);

    expect(validateReportNote('Check https://spam.example.com now').valid).toBe(false);
    expect(validateReportNote('Visit www.example.org for updates').valid).toBe(false);
    expect(validateReportNote('Call me at +91 98765-43210 asap').valid).toBe(false);
    expect(validateReportNote('Call 9876543210').valid).toBe(false);
    expect(validateReportNote('<script>alert(1)</script>').valid).toBe(false);
    expect(validateReportNote('a'.repeat(201)).valid).toBe(false);
  });

  it('validates emails, passwords, and pilot feedback ratings', () => {
    expect(validateEmail('aarohi@example.com').valid).toBe(true);
    expect(validateEmail('bad-email').valid).toBe(false);

    expect(validatePassword('secret1').valid).toBe(true);
    expect(validatePassword('12345').valid).toBe(false);

    expect(
      validateFeedbackPayload({ etaRating: 5, notificationRating: 4, bugs: '', ideas: 'Dark map' })
        .valid
    ).toBe(true);
    expect(validateFeedbackPayload({ etaRating: 0, notificationRating: 4 }).valid).toBe(false);
  });
});
