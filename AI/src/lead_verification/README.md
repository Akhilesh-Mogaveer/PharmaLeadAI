# PharmaLead AI — Lead Verification Intelligence (Phase 3)

## 1. Overview & Architecture

The **Lead Verification Intelligence** module evaluates the **reliability, authenticity, and factual consistency** of B2B pharmaceutical leads.

```text
AI/src/lead_verification/
├── __init__.py                  # Public exports
├── schemas.py                   # Pydantic schemas (EvidenceRecord, DataConflict, TrustWeightsConfig, etc.)
├── evidence_collector.py        # Assembles multi-source evidence chain of custody
├── organization_verifier.py     # Verifies institutional legitimacy, hospital category, and branch hierarchy
├── contact_verifier.py          # Verifies HCP designation, email-domain alignment, and E.164 phone
├── conflict_detector.py         # Cross-source factual discrepancy and conflict engine
├── trust_scorer.py              # 6-dimension explainable weighted trust scoring
├── action_generator.py          # Prescriptive verification actions and human-review flags
├── verification_service.py      # High-level LeadVerificationService orchestrator
└── README.md                    # Subsystem documentation
```

---

## 2. Independence from Phase 2 (Lead Qualification)

A fundamental design invariant of PharmaLead AI is that **Commercial Opportunity** is independent from **Information Trustworthiness**:

| Dimension | Phase 2 — Lead Qualification | Phase 3 — Lead Verification |
| :--- | :--- | :--- |
| **Primary Goal** | Measure commercial deal value & fit | Measure information authenticity & reliability |
| **Output Metric** | **Priority Score** (0–100) & Priority Category | **Trust Score** (0–100) & Verification Status |
| **Core Drivers** | Budget, purchase intent, product interest, therapy area | Document evidence, domain alignment, phone format, conflicts |
| **Impact of Scant Data**| Receives neutral score (50/100) without penalty | Receives `Insufficient Evidence` status, alerts for review |
| **Example Divergence**| ₹5 Crore tender from blurry scan: **High Priority** | Incomplete phone / degraded OCR: **Low Trust / Review** |

---

## 3. Evidence Model & Provenance Tracking

Every verified field is anchored to an `EvidenceRecord`:
- **Source Category**: `USER_SUBMISSION`, `DOCUMENT_EXTRACTION`, `INTERNAL_CRM`, `OFFICIAL_REGISTRY`, `THIRD_PARTY_VERIFIER`.
- **Verification Method**: `SYNTACTIC_CHECK`, `DOMAIN_MATCHING`, `DOCUMENT_OCR_EXTRACTION`, `REGISTRY_LOOKUP`, `CROSS_RECORD_CORRELATION`.
- **Evidence Nature**: `SUPPORTING`, `CONTRADICTING`, or `NEUTRAL_INSUFFICIENT`.
- **Confidence**: Numerical certainty $[0.0, 1.0]$.

*Rule: Self-reported user submissions are never treated as independently verified evidence.*

---

## 4. Cross-Source Conflict Detection

The engine detects multi-source inconsistencies across records:
1. **Organization Name Conflict**: Document header differs from CRM master data.
2. **Location / Address Conflict**: Claimed operational territory contradicts physical facility location.
3. **Domain-Entity Mismatch**: Contact claims Apollo Hospital but uses `@fortishealthcare.com` or an unrelated domain.
4. **Duplicate Contact Cross-Affiliation**: Same doctor or procurement lead listed under competing hospital networks.
5. **Hospital Branch Variant**: Campus mismatch under a parent network (flagged as `INFO`, non-blocking).
6. **Phone Number Conflict**: Multiple conflicting contact numbers observed across sources.
7. **Organization Type Clash**: Claimed as "Multispecialty Hospital", but registered as "Retail Chemist".

---

## 5. Trust Scoring Methodology

The overall trust score ($[0.0, 100.0]$) is computed across 6 weighted dimensions:

| Dimension | Default Weight | Focus |
| :--- | :---: | :--- |
| **Organization Identity Evidence** | 25% | Supported category (Hospital, Lab, Clinic), canonical identity, document backing |
| **Contact Reliability** | 20% | Valid email, valid E.164 phone, appropriate clinical/procurement role |
| **Domain Alignment** | 15% | Official corporate/hospital domain vs free provider (`gmail.com`) vs mismatch |
| **Location Consistency** | 10% | Physical city/branch alignment with territory and records |
| **Evidence Quality & Provenance** | 15% | LayoutLM document extraction / CRM benchmarks vs uncorroborated manual entry |
| **Information Consistency** | 15% | Deduction for detected data discrepancies (Critical: -15 to -25; Warning: -10) |

### Trust Categories:
- **High Trust** ($\ge 75.0$): Complete evidence, verified identity, zero critical conflicts.
- **Moderate Trust** ($50.0 - 74.9$): Partially verified, single communication channel, minor gaps.
- **Low Trust** ($< 50.0$): Invalid communication channels, critical cross-record conflicts.
- **Insufficient Evidence**: Data completeness $< 40\%$ regardless of score.

---

## 6. How to Invoke the Service

```python
from AI.src.lead_intelligence.schemas import LeadRecord
from AI.src.lead_verification.service import LeadVerificationService

service = LeadVerificationService()

# Verify a single lead
result = service.verify_lead(lead_record)

print(f"Trust Score: {result.overall_trust_score}/100 ({result.trust_category.value})")
print(f"Verification Status: {result.overall_verification_status.value}")
print(f"Conflicts Detected: {len(result.conflicts)}")
print(f"Human Review Needed: {result.requires_human_review}")
for action in result.recommended_actions:
    print(f" - Next Step: {action}")
```

---

## 7. Verification Limitations & Future Integrations

- **Current Implementation**: Operates on local syntactic checks, LayoutLM document OCR provenance, domain pattern analysis, internal CRM correlation, and simulated registry lookups.
- **What is NOT Claimed**:
  - Valid email syntax does not guarantee inbox existence or email deliverability (SMTP handshake required).
  - Valid E.164 phone syntax does not prove personhood or SIM ownership (HLR/SMS verification required).
  - High trust does not constitute statutory legal certification (CDSCO/NABH API required).
- **Future Production Integrations**:
  - Live CDSCO (Central Drugs Standard Control Organisation) registry API lookup.
  - Live NABH (National Accreditation Board for Hospitals) accreditation validation.
  - SMTP real-time mailbox verification.
  - Truecaller / Telecom HLR lookup for verified corporate caller ID.
