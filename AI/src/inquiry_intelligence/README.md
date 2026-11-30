# Inquiry Intelligence Subsystem

The Inquiry Intelligence module (`AI/src/inquiry_intelligence/`) processes unstructured text inquiries (emails, web forms, procurement requests, WhatsApp business leads) from prospective healthcare accounts into structured, actionable commercial intelligence.

## Features
1. **Multi-Intent Classification (`intent_classifier.py`)**:
   - 10 business intents: Product Inquiry, Purchase Intent, Pricing Request, Demo Request, Technical Support, Distributor Partnership, Bulk Procurement, Tender/RFQ, General Information, Follow-up Response.
   - Extracts supporting snippets and confidence scores.
2. **Business Entity Extraction (`entity_extractor.py`)**:
   - Extracts organization names, medical contacts, locations, products, therapeutic areas, quantities, budgets, emails, phone numbers, and delivery timelines.
   - Leverages Phase 1 normalization (`normalize_organization_name`, `normalize_contact_name`, `validate_email`, `validate_phone`).
3. **Structured Customer Requirements (`requirement_extractor.py`)**:
   - Parses explicit customer needs, quantities, requested deliverables (pricing, specs, demo), and explicitly stated urgency.
   - Missing urgency is flagged as `unknown` unless supported by explicit evidence.
4. **Product Interest & Alignment (`product_interest_analyzer.py`)**:
   - Maps inquiries to approved pharmaceutical therapeutic areas: Oncology, Biologics, Diagnostics, and Critical Care.
5. **Inquiry Classification (`inquiry_classifier.py`)**:
   - Classifies commercial accounts and separates explicit facts from inferred attributes.
