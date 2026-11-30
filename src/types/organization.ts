import { EntityType, TherapeuticArea } from './lead';

export interface Organization {
  id: string;
  name: string;
  entityType: EntityType;
  registrationNumber: string;
  city: string;
  state: string;
  territory: string;
  address: string;
  primaryTherapeuticAreas: TherapeuticArea[];
  scaleIndicator: string; // e.g., "650 Beds • NABL & NABH Accredited"
  annualProcurementTier: 'Enterprise Tier 1' | 'Institutional Tier 2' | 'Regional Tier 3';
  existingRelationship: boolean;
  accountOwnerId: string | null;
  website: string;
}
