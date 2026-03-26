from __future__ import annotations

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from service import main as ml_main


def _fake_score_pairs(df: pd.DataFrame, bundle: dict) -> np.ndarray:
    return np.linspace(1.0, 0.1, len(df), dtype=float)


def _fake_feature_contributions(df: pd.DataFrame, bundle: dict, top_n: int = 30, sort_by_abs: bool = True):
    out = []
    for _, row in df.iterrows():
        out.append(
            {
                "category": str(row.get("loyalty_cashback_category_nm", "")),
                "feature_contributions": [
                    {"feature": "num__offer_score", "contribution": 0.5},
                    {"feature": "cat__loyalty_cashback_category_nm", "contribution": 0.2},
                ],
            }
        )
    return out


def _patch_runtime(monkeypatch):
    monkeypatch.setattr(
        ml_main,
        "get_reco_bundle",
        lambda: {
            "feature_num": ["offer_score", "cb_percent"],
            "feature_cat": ["loyalty_cashback_category_nm"],
        },
    )
    monkeypatch.setattr(ml_main, "score_pairs", _fake_score_pairs)
    monkeypatch.setattr(ml_main, "get_feature_contributions", _fake_feature_contributions)
    monkeypatch.setattr(
        ml_main,
        "get_runtime_info",
        lambda: {"model_version": "reco=test;budget=test", "data_snapshot": "reference_merged.csv@123"},
    )
    monkeypatch.setattr(
        ml_main,
        "get_reference_df",
        lambda: pd.DataFrame(
            {
                "party_rk": [1001],
                "hcb_month": [pd.Timestamp("2026-03-01")],
                "loyalty_cashback_category_nm": ["Супермаркеты"],
                "offer_score": [0.8],
                "cb_percent": [10.0],
            }
        ),
    )


def test_recommendations_empty_pairs_validation_error(monkeypatch):
    _patch_runtime(monkeypatch)
    client = TestClient(ml_main.app)

    response = client.post(
        "/v1/cashbacks/recommendations",
        json={"pairs": [], "top_k": 5},
    )

    assert response.status_code == 422


def test_recommendations_invalid_feature_types_still_safe(monkeypatch):
    _patch_runtime(monkeypatch)
    client = TestClient(ml_main.app)

    response = client.post(
        "/v1/cashbacks/recommendations",
        json={
            "pairs": [
                {
                    "party_rk": "bad-id",
                    "hcb_month": "not-a-date",
                    "loyalty_cashback_category_nm": "Аптеки",
                    "cb_percent": "oops",
                }
            ],
            "top_k": 3,
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["cashbacks"] == ["Аптеки"]
    assert body["model_version"] == "reco=test;budget=test"
    assert body["data_snapshot"] == "reference_merged.csv@123"


def test_recommendations_ood_client_without_history(monkeypatch):
    _patch_runtime(monkeypatch)
    client = TestClient(ml_main.app)

    response = client.post(
        "/v1/cashbacks/recommendations",
        json={
            "pairs": [
                {
                    "party_rk": 99999999,
                    "hcb_month": "2026-03-01",
                    "loyalty_cashback_category_nm": "Такси",
                    "cb_percent": 7,
                }
            ],
            "top_k": 3,
            "client_id": 99999999,
            "month": "2026-03-01",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["cashbacks"] == ["Такси"]


def test_recommendations_missing_budget_bundle_keeps_response(monkeypatch):
    _patch_runtime(monkeypatch)
    monkeypatch.setattr(
        ml_main,
        "get_budget_bundle",
        lambda: (_ for _ in ()).throw(FileNotFoundError("budget bundle missing")),
    )
    client = TestClient(ml_main.app)

    response = client.post(
        "/v1/cashbacks/recommendations",
        json={
            "pairs": [
                {
                    "party_rk": 1001,
                    "hcb_month": "2026-03-01",
                    "loyalty_cashback_category_nm": "Супермаркеты",
                    "cb_percent": 5,
                    "budget_per_client": 1000,
                }
            ],
            "top_k": 1,
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["predictions"][0]["pred_expected_cashback"] is None


def test_recommendations_scoring_failure_returns_500(monkeypatch):
    _patch_runtime(monkeypatch)
    monkeypatch.setattr(
        ml_main,
        "score_pairs",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("scoring failed")),
    )
    client = TestClient(ml_main.app)

    response = client.post(
        "/v1/cashbacks/recommendations",
        json={
            "pairs": [
                {
                    "party_rk": 1001,
                    "hcb_month": "2026-03-01",
                    "loyalty_cashback_category_nm": "Супермаркеты",
                    "cb_percent": 5,
                }
            ],
            "top_k": 1,
        },
    )

    assert response.status_code == 500
    assert "Prediction failed" in response.json()["detail"]
