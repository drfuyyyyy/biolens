"""create soins compta tables

Revision ID: 20260516_0001
Revises:
Create Date: 2026-05-16
"""

from alembic import op
import sqlalchemy as sa


revision = "20260516_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "patients",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("nom", sa.String(), nullable=False),
        sa.Column("prenom", sa.String(), nullable=False),
        sa.Column("tel", sa.String(), nullable=False),
        sa.Column("adresse", sa.String(), nullable=False),
        sa.Column("code_acces", sa.String(), nullable=False),
        sa.Column("ville", sa.String(), nullable=False),
        sa.Column("lieu", sa.String(), nullable=False),
        sa.Column("acte", sa.String(), nullable=False),
        sa.Column("is_confrere", sa.Boolean(), nullable=False),
        sa.Column("prescripteur", sa.String(), nullable=True),
        sa.Column("actif", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_patients_actif"), "patients", ["actif"], unique=False)
    op.create_index(op.f("ix_patients_id"), "patients", ["id"], unique=False)
    op.create_index(op.f("ix_patients_nom"), "patients", ["nom"], unique=False)

    op.create_table(
        "sessions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sessions_date"), "sessions", ["date"], unique=True)
    op.create_index(op.f("ix_sessions_id"), "sessions", ["id"], unique=False)

    op.create_table(
        "soins",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("session_id", sa.Integer(), nullable=False),
        sa.Column("patient_id", sa.Integer(), nullable=False),
        sa.Column("statut", sa.String(), nullable=False),
        sa.Column("certif", sa.Boolean(), nullable=False),
        sa.Column("paye", sa.Boolean(), nullable=False),
        sa.Column("mode_paiement", sa.String(), nullable=True),
        sa.Column("montant", sa.Float(), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("ordre", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"]),
        sa.ForeignKeyConstraint(["session_id"], ["sessions.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_soins_id"), "soins", ["id"], unique=False)
    op.create_index(op.f("ix_soins_patient_id"), "soins", ["patient_id"], unique=False)
    op.create_index(op.f("ix_soins_session_id"), "soins", ["session_id"], unique=False)

    op.create_table(
        "corrections",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("soin_id", sa.Integer(), nullable=False),
        sa.Column("champ", sa.String(), nullable=False),
        sa.Column("ancienne_val", sa.String(), nullable=False),
        sa.Column("nouvelle_val", sa.String(), nullable=False),
        sa.Column("motif", sa.Text(), nullable=False),
        sa.Column("corrige_le", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["soin_id"], ["soins.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_corrections_champ"), "corrections", ["champ"], unique=False)
    op.create_index(op.f("ix_corrections_corrige_le"), "corrections", ["corrige_le"], unique=False)
    op.create_index(op.f("ix_corrections_id"), "corrections", ["id"], unique=False)
    op.create_index(op.f("ix_corrections_soin_id"), "corrections", ["soin_id"], unique=False)


def downgrade():
    op.drop_index(op.f("ix_corrections_soin_id"), table_name="corrections")
    op.drop_index(op.f("ix_corrections_id"), table_name="corrections")
    op.drop_index(op.f("ix_corrections_corrige_le"), table_name="corrections")
    op.drop_index(op.f("ix_corrections_champ"), table_name="corrections")
    op.drop_table("corrections")
    op.drop_index(op.f("ix_soins_session_id"), table_name="soins")
    op.drop_index(op.f("ix_soins_patient_id"), table_name="soins")
    op.drop_index(op.f("ix_soins_id"), table_name="soins")
    op.drop_table("soins")
    op.drop_index(op.f("ix_sessions_id"), table_name="sessions")
    op.drop_index(op.f("ix_sessions_date"), table_name="sessions")
    op.drop_table("sessions")
    op.drop_index(op.f("ix_patients_nom"), table_name="patients")
    op.drop_index(op.f("ix_patients_id"), table_name="patients")
    op.drop_index(op.f("ix_patients_actif"), table_name="patients")
    op.drop_table("patients")
