from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.ai.schemas import DraftSet, DraftVariant, PostTriage, TriageBatch
from app.api.deps import get_ai
from app.connectors.sample import SampleConnector
from app.db.enums import LifeEvent, OutreachRecommendation, Sensitivity
from app.db.models import Campaign, Post
from app.services.matching import is_different_event
from app.services.search import create_run, execute_run
from tests.fakes import FakeLLM
from tests.test_triage import ids_in


def babies_and_homes(schema: type, user: str) -> TriageBatch | DraftSet:
    """Even post ids are about a new home (relevance 90), odd ones about a new baby (50)."""
    if schema is TriageBatch:
        return TriageBatch(
            results=[
                PostTriage(
                    post_id=post_id,
                    relevance=90 if post_id % 2 == 0 else 50,
                    life_event=LifeEvent.HOME_PURCHASE if post_id % 2 == 0 else LifeEvent.NEW_BABY,
                    sensitivity=Sensitivity.LOW,
                    recommendation=OutreachRecommendation.ENGAGE,
                    reason="r",
                    summary="s",
                )
                for post_id in ids_in(user)
            ]
        )
    return DraftSet(variants=[DraftVariant(tone="warm", text="Congratulations!")])


def test_only_a_real_event_the_campaign_did_not_pick_is_different() -> None:
    assert is_different_event(["new_baby"], LifeEvent.HOME_PURCHASE)
    assert is_different_event(["new_baby"], LifeEvent.OTHER)
    assert not is_different_event(["new_baby"], LifeEvent.NEW_BABY)
    assert not is_different_event(["new_baby"], LifeEvent.NONE)
    assert not is_different_event(["new_baby"], None)  # not sorted yet
    assert not is_different_event([], LifeEvent.HOME_PURCHASE)  # keywords-only campaign


def campaign_for_babies(client: TestClient) -> int:
    client.app.dependency_overrides[get_ai] = lambda: FakeLLM(responder=babies_and_homes)  # type: ignore[attr-defined]
    campaign = client.post(
        "/api/campaigns",
        json={
            "name": "New parents",
            "keywords": ["baby", "home", "house"],
            "life_events": ["new_baby"],
            "sources": ["sample"],
        },
    ).json()
    client.post(f"/api/campaigns/{campaign['id']}/runs")
    cid: int = campaign["id"]
    # Sort every post with the fake AI, as the existing inbox tests do.
    for post in client.get(f"/api/campaigns/{cid}/posts?limit=100").json()["items"]:
        client.post(f"/api/posts/{post['id']}/analyze")
    return cid


def test_inbox_puts_matching_posts_first_and_labels_the_others(client: TestClient) -> None:
    cid = campaign_for_babies(client)

    items: list[dict[str, Any]] = client.get(f"/api/campaigns/{cid}/posts").json()["items"]

    flags = [p["different_event"] for p in items]
    assert True in flags and False in flags
    assert flags == sorted(flags)  # every matching post comes before every different one
    for p in items:
        assert p["different_event"] == (p["analysis"]["life_event"] == "home_purchase")
    # Within each group, still the most relevant first.
    matching = [p["analysis"]["relevance"] for p in items if not p["different_event"]]
    assert matching == sorted(matching, reverse=True)


def test_newest_first_ignores_the_label(client: TestClient) -> None:
    cid = campaign_for_babies(client)

    items = client.get(f"/api/campaigns/{cid}/posts?sort=newest").json()["items"]

    dates = [p["posted_at"] for p in items]
    assert dates == sorted(dates, reverse=True)
    assert len(items) == client.get(f"/api/campaigns/{cid}/posts").json()["total"]  # none hidden


def test_automatic_drafts_go_to_matching_posts_first(db: Session) -> None:
    campaign = Campaign(
        name="New parents",
        keywords=["baby", "home", "house"],
        life_events=["new_baby"],
        sources=["sample"],
    )
    db.add(campaign)
    db.commit()

    execute_run(
        db,
        create_run(db, campaign).id,
        connector_factory=lambda platform: SampleConnector(),
        ai=FakeLLM(responder=babies_and_homes),
        triage_model="m",
        draft_model="m",
        predraft_limit=2,
    )

    drafted = [p for p in db.query(Post).filter_by(campaign_id=campaign.id) if p.drafts]
    assert len(drafted) == 2
    assert all(p.analysis and p.analysis.life_event == LifeEvent.NEW_BABY for p in drafted)
    assert not any(p.different_event for p in drafted)
