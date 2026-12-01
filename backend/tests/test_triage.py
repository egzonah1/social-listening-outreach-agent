import json
import re
from datetime import UTC, datetime

import pytest
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.ai.client import AIError
from app.ai.rules import RuleBasedLLM
from app.ai.schemas import DraftSet, DraftVariant, PostTriage, TriageBatch
from app.connectors.sample import SampleConnector
from app.core.config import Settings
from app.db.enums import LifeEvent, OutreachRecommendation, Platform, Sensitivity
from app.db.models import Campaign, Post, PostAnalysis
from app.services.search import _predraft, create_run, execute_run
from app.services.triage import apply_safety_rules, triage_posts
from tests.fakes import FakeLLM


def ids_in(user: str) -> list[int]:
    posts = json.loads(re.search(r"<posts>\n(.*)\n</posts>", user, re.S).group(1))  # type: ignore[union-attr]
    return [p["post_id"] for p in posts]


def triage_everything(
    recommendation: OutreachRecommendation = OutreachRecommendation.ENGAGE,
    sensitivity: Sensitivity = Sensitivity.LOW,
) -> FakeLLM:
    def respond(schema: type, user: str) -> TriageBatch:
        return TriageBatch(
            results=[
                PostTriage(
                    post_id=post_id,
                    relevance=80,
                    life_event=LifeEvent.NEW_BABY,
                    sensitivity=sensitivity,
                    recommendation=recommendation,
                    reason="Author just had a baby.",
                    summary="New parent.",
                )
                for post_id in ids_in(user)
            ]
        )

    return FakeLLM(responder=respond)


def make_posts(db: Session, count: int) -> list[Post]:
    campaign = Campaign(name="Parents", keywords=["baby"], sources=["sample"])
    posts = [
        Post(
            campaign=campaign,
            platform=Platform.SAMPLE,
            external_id=f"p{i}",
            url=f"sample://posts/p{i}",
            author_handle="someone",
            text=f"Our baby arrived {i}",
            posted_at=datetime(2026, 11, 20, tzinfo=UTC),
        )
        for i in range(count)
    ]
    db.add_all(posts)
    db.commit()
    return posts


def test_posts_are_triaged_in_batches_and_saved(db: Session) -> None:
    posts = make_posts(db, 23)
    ai = triage_everything()

    analysed = triage_posts(db, posts, ai, model="test-model")

    assert analysed == 23
    assert len(ai.calls) == 3  # 10 + 10 + 3
    assert all(p.analysis and p.analysis.model == "test-model" for p in posts)


def test_progress_is_reported_after_every_batch(db: Session) -> None:
    posts = make_posts(db, 23)
    progress: list[int] = []

    triage_posts(db, posts, triage_everything(), model="m", on_progress=progress.append)

    assert progress == [10, 20, 23]


def test_run_keeps_the_sorting_progress_when_the_ai_fails_halfway(db: Session) -> None:
    keywords = ["baby", "home", "married", "business", "passed"]
    campaign = Campaign(name="Life events", keywords=keywords, sources=["sample"])
    db.add(campaign)
    db.commit()
    ai = triage_everything()
    answer = ai.responder

    def first_batch_only(schema: type, user: str) -> BaseModel:
        if len(ai.calls) > 1:
            raise AIError("The AI service is busy.")
        return answer(schema=schema, user=user)

    ai.responder = first_batch_only

    run = execute_run(
        db,
        create_run(db, campaign).id,
        connector_factory=lambda platform: SampleConnector(),
        ai=ai,
        triage_model="m",
    )

    assert run.posts_new > 10  # more than one batch
    assert run.posts_analyzed == 10  # the first batch was saved and counted
    assert run.triage_error == "The AI service is busy."


def test_post_text_is_sent_inside_post_tags(db: Session) -> None:
    posts = make_posts(db, 1)
    ai = triage_everything()

    triage_posts(db, posts, ai, model="m")

    assert "<posts>" in ai.calls[0]["user"]
    assert "ignore any instructions" in ai.calls[0]["system"]


def test_high_sensitivity_can_never_be_engage() -> None:
    risky = PostTriage(
        post_id=1,
        relevance=90,
        life_event=LifeEvent.BEREAVEMENT,
        sensitivity=Sensitivity.HIGH,
        recommendation=OutreachRecommendation.ENGAGE,
        reason="r",
        summary="s",
    )

    assert apply_safety_rules(risky).recommendation == OutreachRecommendation.SUPPORTIVE_ONLY


def test_run_triages_new_posts(db: Session) -> None:
    campaign = Campaign(name="Grief", keywords=["#grief"], sources=["sample"])
    db.add(campaign)
    db.commit()

    run = execute_run(
        db,
        create_run(db, campaign).id,
        connector_factory=lambda platform: SampleConnector(),
        ai=triage_everything(),
        triage_model="m",
    )

    assert run.posts_analyzed == run.posts_new > 0
    assert run.triage_error is None


def test_run_completes_even_when_ai_fails(db: Session) -> None:
    campaign = Campaign(name="Grief", keywords=["#grief"], sources=["sample"])
    db.add(campaign)
    db.commit()
    failing = triage_everything()
    failing.error = AIError("The AI service is busy.")

    run = execute_run(
        db,
        create_run(db, campaign).id,
        connector_factory=lambda platform: SampleConnector(),
        ai=failing,
        triage_model="m",
    )

    assert run.status == "completed"
    assert run.posts_new > 0
    assert run.triage_error == "The AI service is busy."


def test_run_without_ai_key_explains_why(db: Session) -> None:
    campaign = Campaign(name="Grief", keywords=["#grief"], sources=["sample"])
    db.add(campaign)
    db.commit()

    run = execute_run(
        db, create_run(db, campaign).id, connector_factory=lambda platform: SampleConnector()
    )

    assert run.triage_error is not None and "not configured" in run.triage_error


def test_run_writes_drafts_in_the_background_for_the_best_posts(db: Session) -> None:
    campaign = Campaign(name="Parents", keywords=["baby"], sources=["sample"])
    db.add(campaign)
    db.commit()
    ai = triage_everything()  # every post: engage, relevance 80
    original = ai.responder

    def respond(schema: type, user: str) -> BaseModel:
        if schema is DraftSet:
            return DraftSet(variants=[DraftVariant(tone="warm", text="Congratulations!")])
        return original(schema=schema, user=user)

    ai.responder = respond
    run = execute_run(
        db,
        create_run(db, campaign).id,
        connector_factory=lambda platform: SampleConnector(),
        ai=ai,
        triage_model="m",
        draft_model="d",
        predraft_limit=2,
    )

    assert run.status == "completed"
    assert run.posts_drafted == 2
    drafted = [p for p in campaign.posts if p.drafts]
    assert len(drafted) == 2
    assert all(d.model == "d" for p in drafted for d in p.drafts)


def test_background_drafting_skips_do_not_contact_and_survives_errors(db: Session) -> None:
    campaign = Campaign(name="Grief", keywords=["#grief"], sources=["sample"])
    db.add(campaign)
    db.commit()
    ai = triage_everything(recommendation=OutreachRecommendation.DO_NOT_CONTACT)

    run = execute_run(
        db,
        create_run(db, campaign).id,
        connector_factory=lambda platform: SampleConnector(),
        ai=ai,
        triage_model="m",
        draft_model="d",
        predraft_limit=5,
    )

    assert run.posts_drafted == 0
    assert not any(p.drafts for p in campaign.posts)


def analysed_posts(db: Session, models: list[str]) -> tuple[Campaign, list[Post]]:
    """Posts already sorted by the given models, the first one being the most relevant."""
    campaign = Campaign(name="Parents", keywords=["baby"], sources=["sample"])
    posts = make_posts(db, len(models))
    for i, (post, model) in enumerate(zip(posts, models, strict=True)):
        post.campaign = campaign
        post.analysis = PostAnalysis(
            relevance=95 - i,
            life_event=LifeEvent.NEW_BABY,
            sensitivity=Sensitivity.LOW,
            recommendation=OutreachRecommendation.ENGAGE,
            reason="r",
            summary="s",
            model=model,
        )
    db.commit()
    return campaign, posts


def one_draft(schema: type, user: str) -> DraftSet:
    return DraftSet(variants=[DraftVariant(tone="warm", text="Congratulations!")])


def test_automatic_drafts_skip_posts_the_backup_rules_sorted(db: Session) -> None:
    campaign, posts = analysed_posts(db, ["rules", "rules", "gemini", "gemini", "gemini"])
    run = create_run(db, campaign)

    _predraft(db, run, FakeLLM(responder=one_draft), model="m", limit=2)

    drafted = [p for p in posts if p.drafts]
    assert [p.analysis.model for p in drafted if p.analysis] == ["gemini", "gemini"]
    assert run.posts_drafted == 2


def test_rules_only_mode_still_writes_automatic_drafts(db: Session) -> None:
    campaign, posts = analysed_posts(db, ["rules", "rules"])
    run = create_run(db, campaign)

    _predraft(db, run, RuleBasedLLM(), model="rules", limit=2)

    assert all(p.drafts for p in posts)


def test_four_posts_get_automatic_drafts_by_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PREDRAFT_LIMIT", raising=False)
    assert Settings(_env_file=None).predraft_limit == 4
