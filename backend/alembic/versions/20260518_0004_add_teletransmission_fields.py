"""add teletransmission fields

Revision ID: 20260518_0004
Revises: 20260516_0003
Create Date: 2026-05-18
"""

from alembic import op
import sqlalchemy as sa


revision = "20260518_0004"
down_revision = "20260516_0003"
branch_labels = None
depends_on = None


def _tables():
    return sa.inspect(op.get_bind()).get_table_names()


def _columns(table_name):
    return {col["name"] for col in sa.inspect(op.get_bind()).get_columns(table_name)}


def _add_column(table_name, column):
    if column.name not in _columns(table_name):
        op.add_column(table_name, column)


def _create_index(name, table_name, columns):
    indexes = {index["name"] for index in sa.inspect(op.get_bind()).get_indexes(table_name)}
    if name not in indexes:
        op.create_index(name, table_name, columns, unique=False)


def upgrade():
    existing_tables = _tables()
    if "praticiens" not in existing_tables:
        op.create_table(
            "praticiens",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("nom", sa.String(), nullable=False),
            sa.Column("prenom", sa.String(), nullable=False),
            sa.Column("numero_adeli", sa.String(length=9), nullable=False),
            sa.Column("numero_rpps", sa.String(length=11), nullable=True),
            sa.Column("iban", sa.String(length=34), nullable=True),
            sa.Column("email", sa.String(), nullable=True),
            sa.Column("telephone", sa.String(), nullable=True),
            sa.Column("psc_access_token", sa.Text(), nullable=True),
            sa.Column("psc_refresh_token", sa.Text(), nullable=True),
            sa.Column("psc_token_expiry", sa.DateTime(), nullable=True),
            sa.Column("santeos_client_id", sa.String(), nullable=True),
            sa.Column("santeos_client_secret", sa.String(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("numero_adeli"),
        )
    _create_index(op.f("ix_praticiens_id"), "praticiens", ["id"])

    if "sessions_soins" not in _tables():
        op.create_table(
            "sessions_soins",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("date", sa.Date(), nullable=False),
            sa.Column("praticien_id", sa.Integer(), nullable=True),
            sa.Column("notes", sa.Text(), nullable=False, server_default=""),
            sa.Column("cloturee", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.ForeignKeyConstraint(["praticien_id"], ["praticiens.id"]),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("date", "praticien_id", name="uq_session_date_praticien"),
        )
    _create_index(op.f("ix_sessions_soins_date"), "sessions_soins", ["date"])
    _create_index(op.f("ix_sessions_soins_id"), "sessions_soins", ["id"])

    for column in (
        sa.Column("nir", sa.String(length=15), nullable=True),
        sa.Column("nir_certifie", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("nom_naissance", sa.String(), nullable=True),
        sa.Column("date_naissance", sa.Date(), nullable=True),
        sa.Column("sexe", sa.String(length=1), nullable=True),
        sa.Column("droits_am", sa.JSON(), nullable=True),
        sa.Column("droits_maj_le", sa.DateTime(), nullable=True),
        sa.Column("exo_ald", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("code_exo", sa.String(length=3), nullable=True),
        sa.Column("css_cmu", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("diabetique", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("mutuelle_nom", sa.String(), nullable=True),
        sa.Column("mutuelle_ref", sa.String(), nullable=True),
        sa.Column("telephone", sa.String(), nullable=True),
        sa.Column("email", sa.String(), nullable=True),
        sa.Column("code_postal", sa.String(length=5), nullable=True),
        sa.Column("lieu_soin", sa.String(), nullable=False, server_default="cabinet"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default="1970-01-01 00:00:00"),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default="1970-01-01 00:00:00"),
    ):
        _add_column("patients", column)
    _create_index(op.f("ix_patients_nir"), "patients", ["nir"])

    for column in (
        sa.Column("praticien_id", sa.Integer(), nullable=True),
        sa.Column("code_acte", sa.String(length=10), nullable=False, server_default="SP"),
        sa.Column("libelle_acte", sa.String(), nullable=True),
        sa.Column("quantite", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("type_prescripteur", sa.String(), nullable=True),
        sa.Column("tiers_payant_am", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("tiers_payant_mutuelle", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("montant_total", sa.Float(), nullable=False, server_default="30.0"),
        sa.Column("montant_am", sa.Float(), nullable=True),
        sa.Column("montant_mutuelle", sa.Float(), nullable=True),
        sa.Column("montant_patient", sa.Float(), nullable=True),
        sa.Column("date_paiement", sa.DateTime(), nullable=True),
        sa.Column("reference_paiement", sa.String(), nullable=True),
        sa.Column("fse_generee", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("fse_transmise", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("fse_acceptee", sa.Boolean(), nullable=True),
        sa.Column("fse_id_concentrateur", sa.String(), nullable=True),
        sa.Column("fse_date_transmission", sa.DateTime(), nullable=True),
        sa.Column("fse_retour_noemie", sa.JSON(), nullable=True),
        sa.Column("roc_statut", sa.String(), nullable=True),
        sa.Column("semelle_id", sa.Integer(), nullable=True),
    ):
        _add_column("soins", column)
    _create_index(op.f("ix_soins_praticien_id"), "soins", ["praticien_id"])

    _add_column("corrections", sa.Column("auteur", sa.String(), nullable=False, server_default="praticien"))


def downgrade():
    op.drop_column("corrections", "auteur")
    op.drop_index(op.f("ix_soins_praticien_id"), table_name="soins")
    for column in (
        "semelle_id", "roc_statut", "fse_retour_noemie", "fse_date_transmission",
        "fse_id_concentrateur", "fse_acceptee", "fse_transmise", "fse_generee",
        "reference_paiement", "date_paiement", "montant_patient", "montant_mutuelle",
        "montant_am", "montant_total", "tiers_payant_mutuelle", "tiers_payant_am",
        "type_prescripteur", "quantite", "libelle_acte", "code_acte", "praticien_id",
    ):
        op.drop_column("soins", column)
    op.drop_index(op.f("ix_patients_nir"), table_name="patients")
    for column in (
        "updated_at", "created_at", "lieu_soin", "code_postal", "email", "telephone",
        "mutuelle_ref", "mutuelle_nom", "diabetique", "css_cmu", "code_exo",
        "exo_ald", "droits_maj_le", "droits_am", "sexe", "date_naissance",
        "nom_naissance", "nir_certifie", "nir",
    ):
        op.drop_column("patients", column)
    op.drop_index(op.f("ix_sessions_soins_id"), table_name="sessions_soins")
    op.drop_index(op.f("ix_sessions_soins_date"), table_name="sessions_soins")
    op.drop_table("sessions_soins")
    op.drop_index(op.f("ix_praticiens_id"), table_name="praticiens")
    op.drop_table("praticiens")
