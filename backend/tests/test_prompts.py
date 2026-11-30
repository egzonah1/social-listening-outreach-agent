from app.ai.prompts import DRAFT_SYSTEM, draft_user_message
from app.ai.schemas import TONE_ORDER
from app.db.enums import Platform
from app.db.models import Campaign, Post


def test_draft_prompt_keeps_insurance_to_its_own_draft() -> None:
    assert TONE_ORDER == ("warm", "helpful", "brief", "insurance")
    assert '"warm", "helpful" and "brief" are purely friendly' in DRAFT_SYSTEM
    assert "must NOT mention" in DRAFT_SYSTEM
    assert 'If the recommendation is "engage", also write a fourth variant' in DRAFT_SYSTEM
    assert "says openly" in DRAFT_SYSTEM
    assert 'no "insurance" variant' in DRAFT_SYSTEM


def test_drafts_are_written_in_the_campaign_language_not_the_post_language() -> None:
    assert "Write in the reply language you are given" in DRAFT_SYSTEM
    assert "same language as the post" not in DRAFT_SYSTEM

    campaign = Campaign(name="Weddings", keywords=["engaged"], sources=["mastodon"], language="en")
    german = Post(
        campaign=campaign,
        platform=Platform.MASTODON,
        author_handle="mischi@example.social",
        text="Heute hat er mir einen Heiratsantrag gemacht!",
    )
    assert "Reply language: English" in draft_user_message(german, None, 500, None)

    campaign.language = None  # no language set: English
    assert "Reply language: English" in draft_user_message(german, None, 500, None)
