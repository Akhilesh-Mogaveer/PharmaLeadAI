"""
Seeds baseline RBAC roles, territories, products, representatives, and ABC Multispecialty Hospital
after `alembic upgrade head` has been executed.
Note: Uses environment-provided DEMO_SEED_PASSWORD or generates an ephemeral local password printed once.
"""
import os
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from decimal import Decimal
from app.api.v1.endpoints.auth import ensure_default_roles
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.crm import (
    Contact,
    Lead,
    Organization,
    Product,
    RepresentativeSpecialization,
    RepresentativeTerritory,
    SalesRepresentative,
    Territory,
)
from app.models.iam import User
from app.services.qualification_service import record_or_compute_qualification


def run_seed() -> None:
    db = SessionLocal()
    try:
        roles = ensure_default_roles(db)
        seed_pw = os.getenv("DEMO_SEED_PASSWORD") or secrets.token_urlsafe(12)

        users_spec = [
            ("admin@pharmalead-demo.in", "Rohan Deshpande", "Administrator"),
            ("manager@pharmalead-demo.in", "Meenakshi Iyer", "Sales Manager"),
            ("ananya.rao@pharmalead-demo.in", "Ananya Rao", "Sales Representative"),
            ("vikram.malhotra@pharmalead-demo.in", "Vikram Malhotra", "Business Development Manager"),
        ]
        created_users = {}
        for email, name, rname in users_spec:
            u = db.query(User).filter(User.email == email).first()
            if not u:
                u = User(
                    email=email,
                    full_name=name,
                    password_hash=hash_password(seed_pw),
                    role_id=roles[rname].id,
                    is_active=True,
                )
                db.add(u)
                db.flush()
            created_users[email] = u

        terr = db.query(Territory).filter(Territory.code == "TERR-KA-BLR").first()
        if not terr:
            terr = Territory(
                code="TERR-KA-BLR",
                name="Karnataka Metro (Bengaluru)",
                region="South Zone",
                cities=["Bengaluru"],
            )
            db.add(terr)
            db.flush()

        prod = db.query(Product).filter(Product.sku_code == "ONC-NGS-500").first()
        if not prod:
            prod = Product(
                sku_code="ONC-NGS-500",
                name="OncoTrack Comprehensive NGS Assay Suite",
                therapeutic_area="Oncology",
                category="Molecular Assay",
                regulatory_class="CDSCO Class C IVD",
            )
            db.add(prod)
            db.flush()

        rep = db.query(SalesRepresentative).filter(SalesRepresentative.employee_code == "REP-01").first()
        if not rep:
            rep = SalesRepresentative(
                user_id=created_users["ananya.rao@pharmalead-demo.in"].id,
                employee_code="REP-01",
                full_name="Ananya Rao",
                email="ananya.rao@pharmalead-demo.in",
                city="Bengaluru",
                max_capacity=12,
                active_lead_count=0,
                conversion_rate_pct=Decimal("38.50"),
            )
            db.add(rep)
            db.flush()
            db.add(RepresentativeTerritory(representative_id=rep.id, territory_id=terr.id, is_primary=True))
            db.add(
                RepresentativeSpecialization(
                    representative_id=rep.id,
                    therapeutic_area="Oncology",
                    segment_focus="Multispecialty Hospital",
                    is_primary=True,
                )
            )

        org = db.query(Organization).filter(Organization.registration_number == "KA-BLR-HOSP-88412").first()
        if not org:
            org = Organization(
                name="ABC Multispecialty Hospital",
                entity_type="Multispecialty Hospital",
                registration_number="KA-BLR-HOSP-88412",
                city="Bengaluru",
                state="Karnataka",
                territory_id=terr.id,
                scale_indicator="650 Beds • NABH & NABL Molecular Lab",
                existing_relationship=True,
            )
            db.add(org)
            db.flush()

            contact = Contact(
                organization_id=org.id,
                full_name="Dr. Arvind Deshmukh",
                job_title="Head of Molecular Oncology & Diagnostics",
                department="Molecular Oncology",
                email="a.deshmukh@abcmultispecialty-demo.in",
                phone="+91 80 4129 8800",
                consent_status="Granted",
            )
            db.add(contact)
            db.flush()

            lead = Lead(
                lead_code="LEAD-1001",
                organization_id=org.id,
                primary_contact_id=contact.id,
                territory_id=terr.id,
                product_id=prod.id,
                entity_type="Multispecialty Hospital",
                therapeutic_area="Oncology",
                product_interest=prod.name,
                lead_source="Product Demo Request",
                city="Bengaluru",
                purchase_intent="High - Immediate Evaluation",
                estimated_potential_lakhs=Decimal("85.00"),
                created_by_id=created_users["manager@pharmalead-demo.in"].id,
            )
            db.add(lead)
            db.flush()
            record_or_compute_qualification(db, lead)

        db.commit()
        print("Seed completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
