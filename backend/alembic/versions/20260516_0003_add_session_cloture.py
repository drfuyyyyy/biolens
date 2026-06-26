"""add session cloture

Revision ID: 20260516_0003
Revises: 20260516_0002
Create Date: 2026-05-16
"""

from alembic import op
import sqlalchemy as sa


revision = "20260516_0003"
down_revision = "20260516_0002"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("sessions", sa.Column("cloturee", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("sessions", sa.Column("cloturee_le", sa.DateTime(), nullable=True))
    op.add_column("sessions", sa.Column("recap", sa.Text(), nullable=False, server_default=""))


def downgrade():
    op.drop_column("sessions", "recap")
    op.drop_column("sessions", "cloturee_le")
    op.drop_column("sessions", "cloturee")
