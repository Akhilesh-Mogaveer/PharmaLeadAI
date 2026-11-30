import os
from pathlib import Path
import tempfile
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

# Configure isolated test environment BEFORE importing app modules
_TMP_DIR = tempfile.mkdtemp(prefix="pharmalead_pytest_")
_TEST_DB_PATH = Path(_TMP_DIR) / "test_pharmalead.db"
_UPLOAD_DIR = Path(_TMP_DIR) / "uploads"

os.environ["APP_ENV"] = "testing"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH.as_posix()}"
os.environ["JWT_SECRET_KEY"] = "pytest_isolated_secret_key_for_jwt_signing_validation_64_chars_ok"
os.environ["MAX_UPLOAD_SIZE_MB"] = "1"
os.environ["UPLOAD_STORAGE_DIR"] = str(_UPLOAD_DIR)

from app.core.config import get_settings
get_settings.cache_clear()

from app.db.session import build_engine, get_db
from app.main import app


@pytest.fixture(scope="session")
def migrated_engine():
    backend_root = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_root / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_root / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", os.environ["DATABASE_URL"])

    # Create schema strictly via Alembic migrations from an empty database
    command.upgrade(alembic_cfg, "head")
    eng = build_engine(os.environ["DATABASE_URL"])
    yield eng
    eng.dispose()


@pytest.fixture()
def db_session(migrated_engine):
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=migrated_engine)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(migrated_engine):
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=migrated_engine)

    def _override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
