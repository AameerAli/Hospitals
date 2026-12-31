import { describe, expect, it } from 'vitest';
import { computeDiff, redactSensitiveFields } from '../../packages/audit/src/index.js';
import { translatePlaceholdersToPg } from '../../packages/database/src/postgres-adapter.js';
import { computeCertificateStatus, slugify } from '../../packages/domain/src/index.js';

describe('HospitalOS Domain & Audit Unit Tests', () => {
  it('computes accurate field-level before/after diffs', () => {
    const result = computeDiff(
      { fullName: 'Dr. A', consultationFee: 500, removed: 'old' },
      { fullName: 'Dr. A', consultationFee: 700, added: 'new' }
    );
    expect(result.changedFields).toContain('consultationFee');
    expect(result.changedFields).toContain('added');
    expect(result.changedFields).toContain('removed');
    expect(result.changedFields).not.toContain('fullName');
  });

  it('redacts passwords and secrets from audit snapshots', () => {
    const clean = redactSensitiveFields({
      email: 'sup1@hospital.com',
      password: 'plain-password',
      password_hash: 'hash',
      token: 'jwt',
      nested: { secret: 'xyz', ok: 1 },
    });
    expect(clean?.password).toBe('[REDACTED]');
    expect(clean?.password_hash).toBe('[REDACTED]');
    expect(clean?.token).toBe('[REDACTED]');
    expect((clean?.nested as Record<string, unknown>).secret).toBe('[REDACTED]');
    expect((clean?.nested as Record<string, unknown>).ok).toBe(1);
  });

  it('translates portable SQL ? placeholders to PostgreSQL $n placeholders safely', () => {
    const sql = "SELECT * FROM doctors WHERE tenant_id = ? AND name != 'why?' AND is_active = ?";
    expect(translatePlaceholdersToPg(sql)).toBe(
      "SELECT * FROM doctors WHERE tenant_id = $1 AND name != 'why?' AND is_active = $2"
    );
  });

  it('accurately computes certificate expiry status', () => {
    const now = new Date('2026-12-31T00:00:00Z');
    expect(computeCertificateStatus('2026-12-01', now)).toBe('expired');
    expect(computeCertificateStatus('2027-01-20', now)).toBe('expiring_soon');
    expect(computeCertificateStatus('2028-06-01', now)).toBe('valid');
    expect(computeCertificateStatus(null, now)).toBe('valid');
  });

  it('slugifies hospital and doctor names cleanly', () => {
    expect(slugify('Dr. Arvind Krishnan (Cardiology)!')).toBe('dr-arvind-krishnan-cardiology');
  });
});
