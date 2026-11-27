"""Versioned expert parameters, AI decisions, frozen experiments and change history."""

import sqlalchemy as sa

from alembic import op

revision = "0025_clinical_ai"
down_revision = "0024_sppb_measurements"
branch_labels = depends_on = None


def common():
    return [
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    ]


def upgrade():
    op.create_table(
        "clinical_policies",
        *common(),
        sa.Column("study_id", sa.Uuid(), sa.ForeignKey("studies.id"), nullable=False),
        sa.Column("revision_no", sa.Integer(), nullable=False),
        sa.Column("config", sa.JSON(), nullable=False),
        sa.Column("reason", sa.String(1000), nullable=False),
        sa.UniqueConstraint("study_id", "revision_no"),
        sa.CheckConstraint("revision_no > 0", name="ck_clinical_policy_revision"),
    )
    op.create_table(
        "clinical_experiments",
        *common(),
        sa.Column("study_id", sa.Uuid(), sa.ForeignKey("studies.id"), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("input_data", sa.JSON(), nullable=False),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.CheckConstraint("kind IN ('model','evaluation')", name="ck_clinical_experiment_kind"),
    )
    op.create_table(
        "clinical_decisions",
        *common(),
        sa.Column("participant_id", sa.Uuid(), sa.ForeignKey("participants.id"), nullable=False),
        sa.Column("policy_id", sa.Uuid(), sa.ForeignKey("clinical_policies.id"), nullable=False),
        sa.Column("parent_id", sa.Uuid(), sa.ForeignKey("clinical_decisions.id")),
        sa.Column("input_data", sa.JSON(), nullable=False),
        sa.Column("result", sa.JSON(), nullable=False),
    )
    op.create_index(
        "ix_clinical_decision_participant", "clinical_decisions", ["participant_id", "created_at"]
    )
    op.create_table(
        "clinical_changes",
        *common(),
        sa.Column("study_id", sa.Uuid(), sa.ForeignKey("studies.id"), nullable=False),
        sa.Column("revision_no", sa.Integer(), nullable=False),
        sa.Column("operation", sa.String(20), nullable=False),
        sa.Column("policy_id", sa.Uuid(), sa.ForeignKey("clinical_policies.id")),
        sa.Column("decision_id", sa.Uuid(), sa.ForeignKey("clinical_decisions.id")),
        sa.Column("experiment_id", sa.Uuid(), sa.ForeignKey("clinical_experiments.id")),
        sa.Column("reason", sa.String(1000), nullable=False),
        sa.UniqueConstraint("study_id", "revision_no"),
        sa.CheckConstraint("revision_no > 0", name="ck_clinical_change_revision"),
        sa.CheckConstraint(
            "operation IN ('activate','publish','withdraw')", name="ck_clinical_change_operation"
        ),
        sa.CheckConstraint(
            "(CASE WHEN policy_id IS NULL THEN 0 ELSE 1 END + "
            "CASE WHEN decision_id IS NULL THEN 0 ELSE 1 END + "
            "CASE WHEN experiment_id IS NULL THEN 0 ELSE 1 END) = 1",
            name="ck_clinical_change_target",
        ),
    )


def downgrade():
    names = ["clinical_changes", "clinical_decisions", "clinical_experiments", "clinical_policies"]
    op.execute("LOCK TABLE " + ", ".join(names) + " IN ACCESS EXCLUSIVE MODE")
    if any(op.get_bind().scalar(sa.text(f"SELECT count(*) FROM {name}")) for name in names):
        raise RuntimeError("clinical AI evidence exists; downgrade refused")
    for name in names:
        op.drop_table(name)
