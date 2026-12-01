"""add replies_limited to posts

Revision ID: 5e2a7c9d1b30
Revises: b7e3a91c5d24
Create Date: 2026-12-01 10:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "5e2a7c9d1b30"
down_revision: str | Sequence[str] | None = "b7e3a91c5d24"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "posts",
        sa.Column("replies_limited", sa.Boolean(), server_default=sa.false(), nullable=False),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("posts", "replies_limited")
