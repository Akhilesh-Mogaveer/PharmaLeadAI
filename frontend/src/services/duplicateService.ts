import { Lead } from '@/types';

export interface DuplicateCheckMatch {
  matchedLead: Lead;
  similarityPct: number;
  reason: string;
  matchingAttributes: string[];
  conflictingAttributes: { field: string; primaryValue: string; candidateValue: string }[];
  recommendedResolution: string;
  classification: 'Probable Entity Duplicate' | 'Affiliated Campus / Wing';
}

const FREE_DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'];

function normOrg(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b(pvt|ltd|private|limited|the|and)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapSimilarity(a: string, b: string): number {
  const na = normOrg(a);
  const nb = normOrg(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const setA = new Set(na.split(' ').filter((w) => w.length > 1));
  const setB = new Set(nb.split(' ').filter((w) => w.length > 1));
  if (!setA.size || !setB.size) return 0;
  let common = 0;
  for (const tok of setA) {
    if (setB.has(tok)) common += 1;
  }
  return common / Math.max(setA.size, setB.size);
}

/**
 * Phase 6 — Multi-Signal Explainable Duplicate & Branch Detection
 * Evaluates Registration ID, Organization Name fuzzy overlap, Normalized Phone,
 * Email & Institutional Domain, and City/Address. Never auto-merges records.
 */
export function checkPotentialDuplicateOnCapture(
  orgName: string,
  email: string,
  phone: string,
  existingLeads: Lead[],
  extra?: { registrationId?: string; city?: string; contactName?: string; address?: string }
): DuplicateCheckMatch | null {
  const candPhone = phone.replace(/\D/g, '').slice(-10);
  const candEmail = email.trim().toLowerCase();
  const candDomain = candEmail.includes('@') ? candEmail.split('@')[1] : '';
  const candReg = (extra?.registrationId || '').trim().toUpperCase();
  const candCity = (extra?.city || '').trim().toLowerCase();

  let best: DuplicateCheckMatch | null = null;

  for (const lead of existingLeads) {
    const exPhone = lead.contactPhone.replace(/\D/g, '').slice(-10);
    const exEmail = lead.contactEmail.trim().toLowerCase();
    const exDomain = exEmail.includes('@') ? exEmail.split('@')[1] : '';
    const exReg = (lead.registrationId || '').trim().toUpperCase();
    const exCity = lead.city.trim().toLowerCase();

    const regExact = Boolean(candReg && exReg && candReg === exReg);
    const emailExact = Boolean(candEmail && exEmail && candEmail === exEmail);
    const phoneExact = Boolean(candPhone.length >= 8 && exPhone.length >= 8 && candPhone === exPhone);
    const domainMatch = Boolean(
      candDomain && exDomain && !FREE_DOMAINS.includes(candDomain) && candDomain === exDomain
    );
    const orgSim = tokenOverlapSimilarity(orgName, lead.organizationName);
    const cityMatch = Boolean(candCity && exCity && candCity === exCity);

    const matchingAttributes: string[] = [];
    if (regExact) matchingAttributes.push(`Exact Registration ID (${candReg})`);
    if (emailExact) matchingAttributes.push(`Exact Email (${candEmail})`);
    else if (domainMatch) matchingAttributes.push(`Institutional Email Domain (@${candDomain})`);
    if (phoneExact) matchingAttributes.push('Normalized Switchboard / Phone');
    if (orgSim >= 0.6) matchingAttributes.push(`Organization Name Similarity (${Math.round(orgSim * 100)}%)`);
    if (cityMatch) matchingAttributes.push(`Geographic Location (${lead.city})`);

    let similarityPct = 0;
    if (regExact) similarityPct = 97;
    else if (emailExact && orgSim >= 0.6) similarityPct = 95;
    else if (phoneExact && orgSim >= 0.6) similarityPct = 91;
    else {
      similarityPct = Math.min(
        94,
        Math.round(
          orgSim * 52 +
            (phoneExact ? 22 : 0) +
            (emailExact ? 22 : domainMatch ? 16 : 0) +
            (cityMatch ? 10 : 0)
        )
      );
    }

    if (similarityPct < 72 || matchingAttributes.length === 0) continue;

    const conflictingAttributes: { field: string; primaryValue: string; candidateValue: string }[] = [];
    if (orgName.trim() && orgName.trim().toLowerCase() !== lead.organizationName.toLowerCase()) {
      conflictingAttributes.push({
        field: 'Organization Name',
        primaryValue: lead.organizationName,
        candidateValue: orgName,
      });
    }
    if (extra?.contactName && extra.contactName.toLowerCase() !== lead.contactName.toLowerCase()) {
      conflictingAttributes.push({
        field: 'Primary Contact',
        primaryValue: lead.contactName,
        candidateValue: extra.contactName,
      });
    }
    if (candEmail && candEmail !== exEmail) {
      conflictingAttributes.push({
        field: 'Contact Email',
        primaryValue: lead.contactEmail,
        candidateValue: email,
      });
    }

    const isBranch =
      orgSim >= 0.6 &&
      !regExact &&
      !emailExact &&
      (/wing|branch|annex|unit|north|east|west|south/i.test(orgName) || (candCity && !cityMatch));

    const match: DuplicateCheckMatch = {
      matchedLead: lead,
      similarityPct,
      reason: `Matched ${lead.organizationName} (${lead.id}) via ${matchingAttributes.slice(0, 2).join(' + ')}.`,
      matchingAttributes,
      conflictingAttributes,
      classification: isBranch ? 'Affiliated Campus / Wing' : 'Probable Entity Duplicate',
      recommendedResolution: isBranch
        ? 'Keep Separate — Link as Affiliated Hospital Wing / Branch'
        : `Human Review — Merge into Golden Record (${lead.id}) if same procurement unit`,
    };

    if (!best || match.similarityPct > best.similarityPct) {
      best = match;
    }
  }

  return best;
}
