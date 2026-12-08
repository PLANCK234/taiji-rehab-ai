"""Bearer tokens for the WeChat mini-program and patient self-reported effort.

Revision ID: 0026_api_bearer_tokens
Revises: 0025_clinical_ai

Downgrade policy (ADR-0032): bearer tokens are ephemeral credentials, so dropping
`api_tokens` only signs mini-program clients out. Patient RPE/difficulty are
self-reported facts; downgrade is refused while any revision stores them.
"""

import sqlalchemy as sa

from alembic import op

revision = "0026_api_bearer_tokens"
down_revision = "0025_clinical_ai"
branch_labels = depends_on = None


def upgrade() -> None:
    op.create_table(
        "api_tokens",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("family_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("rotated_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("kind IN ('access','refresh')", name="ck_api_token_kind"),
    )
    op.create_index("ix_api_tokens_user_id", "api_tokens", ["user_id"])
    op.create_index("ix_api_tokens_family_id", "api_tokens", ["family_id"])
    with op.batch_alter_table("demo_patient_report_revisions") as batch:
        batch.add_column(sa.Column("rpe", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("difficulty", sa.String(20), nullable=True))
        batch.create_check_constraint(
            "ck_patient_report_rpe", "rpe IS NULL OR (rpe >= 6 AND rpe <= 20)"
        )
        batch.create_check_constraint(
            "ck_patient_report_difficulty",
            "difficulty IS NULL OR difficulty IN ('too_easy','suitable','too_hard')",
        )
        batch.create_check_constraint(
            "ck_patient_report_effort_shape",
            "activity_state = 'performed' OR (rpe IS NULL AND difficulty IS NULL)",
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("LOCK TABLE demo_patient_report_revisions IN ACCESS EXCLUSIVE MODE")
    if bind.scalar(
        sa.text(
            "SELECT count(*) FROM demo_patient_report_revisions "
            "WHERE rpe IS NOT NULL OR difficulty IS NOT NULL"
        )
    ):
        raise RuntimeError("patient effort reports exist; downgrade refused")
    with op.batch_alter_table("demo_patient_report_revisions") as batch:
        batch.drop_constraint("ck_patient_report_effort_shape", type_="check")
        batch.drop_constraint("ck_patient_report_difficulty", type_="check")
        batch.drop_constraint("ck_patient_report_rpe", type_="check")
        batch.drop_column("difficulty")
        batch.drop_column("rpe")
    op.drop_index("ix_api_tokens_family_id", table_name="api_tokens")
    op.drop_index("ix_api_tokens_user_id", table_name="api_tokens")
    op.drop_table("api_tokens")
