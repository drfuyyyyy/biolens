"""add soin schedule fields

Revision ID: 20260516_0002
Revises: 20260516_0001
Create Date: 2026-05-16
"""

from alembic import op
import sqlalchemy as sa


revision = "20260516_0002"
down_revision = "20260516_0001"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("soins", sa.Column("heure", sa.String(), nullable=False, server_default=""))
    op.add_column("soins", sa.Column("periode", sa.String(), nullable=False, server_default=""))


def downgrade():
    op.drop_column("soins", "periode")
    op.drop_column("soins", "heure")
