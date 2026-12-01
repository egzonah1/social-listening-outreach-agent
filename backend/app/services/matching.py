"""Does a post match the life events its campaign is looking for?

A keyword can find a post about another life event, for example "got the keys"
to a new business when the campaign is about new homes. Such a post is a
"different event": it is never hidden or deleted, it is only labelled and sorted
after the posts that match.
"""

from collections.abc import Sequence

from sqlalchemy import ColumnElement, and_, case, false

from app.db.enums import LifeEvent
from app.db.models import PostAnalysis


def is_different_event(campaign_events: Sequence[str], detected: LifeEvent | None) -> bool:
    """True when the post is about a real life event the campaign didn't pick.

    A campaign without life events (keywords only) has nothing to differ from.
    """
    if not campaign_events or detected is None or detected == LifeEvent.NONE:
        return False
    return detected.value not in campaign_events


def different_event_rank(campaign_events: Sequence[str]) -> ColumnElement[int]:
    """0 for posts that match (or aren't sorted yet), 1 for different-event posts.

    Used to sort matching posts first; the query must join PostAnalysis.
    """
    if not campaign_events:
        return case((false(), 1), else_=0)
    different = and_(
        PostAnalysis.life_event != LifeEvent.NONE,
        PostAnalysis.life_event.notin_([LifeEvent(e) for e in campaign_events]),
    )
    return case((different, 1), else_=0)
