import { Lead } from '@/types';

/**
 * Simulated Entity Duplicate Detection Service
 * Future Backend Contract: GET /api/leads/{id}/duplicates
 */
export function checkPotentialDuplicateOnCapture(
  orgName: string,
  email: string,
  phone: string,
  existingLeads: Lead[]
): { matchedLead: Lead; similarityPct: number; reason: string } | null {
  const normOrg = orgName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normPhone = phone.replace(/\D/g, '').slice(-8);
  const emailDomain = email.includes('@') ? email.split('@')[1].toLowerCase() : '';

  for (const lead of existingLeads) {
    const existingNormOrg = lead.organizationName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const existingPhone = lead.contactPhone.replace(/\D/g, '').slice(-8);
    const existingDomain = lead.contactEmail.includes('@')
      ? lead.contactEmail.split('@')[1].toLowerCase()
      : '';

    if (normOrg && existingNormOrg && (normOrg.includes(existingNormOrg.slice(0, 10)) || existingNormOrg.includes(normOrg.slice(0, 10)))) {
      return {
        matchedLead: lead,
        similarityPct: 89,
        reason: `Organization name closely matches existing record ${lead.organizationName} (${lead.id}).`,
      };
    }
    if (normPhone.length === 8 && normPhone === existingPhone) {
      return {
        matchedLead: lead,
        similarityPct: 85,
        reason: `Switchboard/contact phone matches ${lead.organizationName} (${lead.id}).`,
      };
    }
    if (emailDomain && !['gmail.com', 'yahoo.com', 'outlook.com'].includes(emailDomain) && emailDomain === existingDomain) {
      return {
        matchedLead: lead,
        similarityPct: 82,
        reason: `Institutional email domain (@${emailDomain}) matches ${lead.organizationName} (${lead.id}).`,
      };
    }
  }
  return null;
}
