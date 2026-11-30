import { EntityType, TherapeuticArea } from './lead';

export interface Representative {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleTitle: string;
  primarySpecialty: TherapeuticArea;
  secondarySpecialties: TherapeuticArea[];
  segmentFocus: EntityType[];
  city: string;
  territory: string;
  region: 'South Zone' | 'West Zone' | 'North Zone';
  activeLeads: number;
  maxCapacity: number;
  activeOpportunities: number;
  conversionRatePct: number;
  avgResponseHours: number;
  availability: 'Available' | 'Near Capacity' | 'At Capacity' | 'On Leave';
  existingOrgIds: string[];
}

export interface TerritorySummary {
  id: string;
  name: string;
  region: 'South Zone' | 'West Zone' | 'North Zone';
  cities: string[];
  assignedRepIds: string[];
  activeLeadsCount: number;
  qualifiedLeadsCount: number;
  pipelineValueLakhs: number;
  capacityUtilizationPct: number;
  targetCoveragePct: number;
}
