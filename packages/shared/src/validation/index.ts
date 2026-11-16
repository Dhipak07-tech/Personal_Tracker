import { COMPLETION_STATUSES } from '../constants';
import { CompletionStatus } from '../types';

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export function validateDurationMinutes(minutes: number): ValidationResult {
  if (minutes == null || isNaN(minutes)) {
    return { isValid: false, error: 'Duration is required.' };
  }
  if (!Number.isInteger(minutes)) {
    return { isValid: false, error: 'Duration must be an integer.' };
  }
  if (minutes < 0) {
    return { isValid: false, error: 'Duration cannot be negative.' };
  }
  if (minutes > 1440 * 7) {
    return { isValid: false, error: 'Duration exceeds maximum limit.' };
  }
  return { isValid: true };
}

/**
 * Validates duration entered in the Complete Activity modal:
 * - Hours and minutes cannot both be zero.
 * - Hours must be a nonnegative integer.
 * - Minutes must be between 0 and 59.
 * - At least one minute must be entered.
 * - Empty input rejected.
 * - Decimal and negative values rejected.
 */
export function validateCompletionDuration(hoursInput: any, minutesInput: any): ValidationResult {
  const hTrim = String(hoursInput === null || hoursInput === undefined ? '' : hoursInput).trim();
  const mTrim = String(minutesInput === null || minutesInput === undefined ? '' : minutesInput).trim();

  if (hTrim === '' && mTrim === '') {
    return { isValid: false, error: 'Please enter the actual time spent on this activity.' };
  }

  const hStr = hTrim === '' ? '0' : hTrim;
  const mStr = mTrim === '' ? '0' : mTrim;

  // Reject decimals, signs, or non-digits
  if (!/^\d+$/.test(hStr)) {
    return { isValid: false, error: 'Hours must be a nonnegative integer without decimals.' };
  }
  if (!/^\d+$/.test(mStr)) {
    return { isValid: false, error: 'Minutes must be a nonnegative integer without decimals.' };
  }

  const h = Number(hStr);
  const m = Number(mStr);

  if (m < 0 || m > 59) {
    return { isValid: false, error: 'Minutes must be between 0 and 59.' };
  }

  if (h < 0) {
    return { isValid: false, error: 'Hours cannot be negative.' };
  }

  const totalMinutes = h * 60 + m;
  if (totalMinutes < 1) {
    return { isValid: false, error: 'Hours and minutes cannot both be zero. At least 1 minute must be recorded.' };
  }

  return { isValid: true };
}

export function validateWorkItemName(name: string): ValidationResult {
  if (!name || typeof name !== 'string') {
    return { isValid: false, error: 'Activity name is required.' };
  }
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return { isValid: false, error: 'Activity name cannot be empty.' };
  }
  if (trimmed.length > 120) {
    return { isValid: false, error: 'Activity name must be 120 characters or fewer.' };
  }
  return { isValid: true };
}

export function validatePlanName(name?: string | null): ValidationResult {
  if (!name) return { isValid: true };
  if (name.length > 120) {
    return { isValid: false, error: 'Plan name must be 120 characters or fewer.' };
  }
  return { isValid: true };
}

export function validateDateRange(startDate: string, endDate: string): ValidationResult {
  if (!startDate || !endDate) {
    return { isValid: false, error: 'Both start date and end date are required.' };
  }
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
    return { isValid: false, error: 'Dates must be formatted as YYYY-MM-DD.' };
  }
  if (endDate < startDate) {
    return { isValid: false, error: 'End date cannot be earlier than start date.' };
  }
  return { isValid: true };
}

export function validateCompletionStatus(status: string): ValidationResult {
  if (!COMPLETION_STATUSES.includes(status as CompletionStatus)) {
    return { isValid: false, error: `Invalid completion status: ${status}` };
  }
  return { isValid: true };
}

export function validateReason(status: CompletionStatus, reason: string | null | undefined): ValidationResult {
  if (status === 'not_completed') {
    if (!reason || reason.trim().length === 0) {
      return { isValid: false, error: 'Please provide a reason for incomplete work.' };
    }
  }
  return { isValid: true };
}
