# PharmaLead AI — Commercial Lead Intelligence & Enterprise CRM

An explainable, compliance-aware B2B pharmaceutical & life-sciences lead intelligence and commercial acceleration frontend built with **React 18, Vite, TypeScript, Tailwind CSS, React Router, Recharts, Framer Motion, and Lucide Icons**.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

To run a production TypeScript + bundle verification:

```bash
npm run build
```

## Core Architecture & Highlights

- **13 Complete Enterprise Screens**: Executive Overview, Lead Intelligence, Lead Capture & Bulk Import, Lead Detail & Explainable Scoring, Duplicate Resolution, Intelligent Assignment Center, Territory Management, Opportunity Pipeline (8-stage Kanban), AI Sales Copilot, Tasks & Follow-ups, Analytics & Predictions, Compliance Center, and Administration.
- **Central Demonstration Scenario (`LEAD-1001`)**: Follow **ABC Multispecialty Hospital, Bengaluru** (*OncoTrack Comprehensive NGS Assay Suite*) seamlessly from Capture & Enrichment → 91% Duplicate Quarantine (`DUP-201`) → 92/100 Explainable Scoring → Smart Specialist Assignment (`Ananya Rao`) → Opportunity Pipeline (`OPP-301`) → Grounded AI Meeting Brief → UCPMP Compliance Gate (`FLAG-701`) → Analytics.
- **4 Role-Specific Experiences**: Switch live in the top navigation between `Administrator`, `Sales Manager`, `Sales Representative`, and `Business Development Manager`.
- **Strict Frontend-Only Integrity**: Uses deterministic, transparent mock services (`src/services/`) and typed REST contracts (`src/services/apiContracts.ts`) ready for FastAPI + PostgreSQL integration without claiming live LLM or trained ML model connectivity.
