from app.ai.prompts import DRAFT_SYSTEM
from app.ai.schemas import TONE_ORDER


def test_draft_prompt_keeps_insurance_to_its_own_draft() -> None:
    assert TONE_ORDER == ("warm", "helpful", "brief", "insurance")
    assert '"warm", "helpful" and "brief" are purely friendly' in DRAFT_SYSTEM
    assert "must NOT mention" in DRAFT_SYSTEM
    assert 'If the recommendation is "engage", also write a fourth variant' in DRAFT_SYSTEM
    assert "says openly" in DRAFT_SYSTEM
    assert 'no "insurance" variant' in DRAFT_SYSTEM
