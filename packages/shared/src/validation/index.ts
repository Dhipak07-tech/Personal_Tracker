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
