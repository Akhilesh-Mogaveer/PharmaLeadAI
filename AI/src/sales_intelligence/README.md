# Sales Intelligence Subsystem

The Sales Intelligence module (`AI/src/sales_intelligence/`) delivers AI-assisted tools for pharmaceutical sales representatives and commercial account executives:

## Capabilities
1. **Intelligent Lead Summaries (`lead_summarizer.py`)**:
   - Synthesizes Phase 1 (Normalization), Phase 2 (Qualification), Phase 3 (Verification), and Inquiry Intelligence.
   - **Crucial Invariant**: Explicitly preserves independence between commercial opportunity priority and information trustworthiness trust score.
2. **Meeting Preparation Briefs (`meeting_preparation.py`)**:
   - Generates pre-meeting briefing dossiers with key discovery questions, information required, and agenda points.
   - Strictly avoids fabricating prior CRM interactions when none are recorded.
3. **Follow-Up Recommendation Engine (`followup_recommender.py`)**:
   - Analyzes intent, qualification tier, verification status, and data gaps to prioritize next actions (demo scheduling, missing contact acquisition, quotation dispatch).
4. **AI Email Draft Generator (`email_draft_generator.py`)**:
   - Generates drafts for 6 commercial communications: Initial Inquiry Response, Product Info Response, Meeting Confirmation, Follow-Up Email, Demo Invitation, and Pricing Inquiry Response.
   - Strict compliance rules: Prices, clinical claims, and certifications are never hallucinated. Placeholders `[Human Completion: ...]` are clearly flagged. Drafts only (`is_automated_send_prohibited = True`).
5. **Grounded Sales Assistant / RAG (`sales_assistant.py`)**:
   - Retrieves answers exclusively from approved product technical dossiers (`ProductKnowledgeBase`) and company regulatory credentials.
   - Cites explicit source IDs (`[SKU-ONCO-500]`, `[KB-CORP-01]`, `[Lead: LEAD-XXXX]`).
   - Declares when information is unavailable and refuses unapproved/off-label medical claims.
