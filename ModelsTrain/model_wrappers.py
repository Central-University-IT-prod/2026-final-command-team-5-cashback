"""
Wrapper classes used by client_budget_predictor_bundle.joblib.
Must be importable so pickle can resolve them when loading the bundle
outside the notebook (e.g. in service/main.py under uvicorn __main__).
"""
from __future__ import annotations

import time
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.base import clone
from catboost import CatBoostRegressor


class LoggedRegressor(RegressorMixin, BaseEstimator):
    _estimator_type = "regressor"

    def __init__(self, name, estimator, enabled=True):
        self.name = name
        self.estimator = estimator
        self.enabled = enabled

    def fit(self, X, y):
        if self.enabled:
            print(f"  [Fit:{self.name}] start | rows={len(X)}")
        t0 = time.perf_counter()
        self.model_ = clone(self.estimator)
        self.model_.fit(X, y)
        if self.enabled:
            print(f"  [Fit:{self.name}] done in {time.perf_counter() - t0:.2f}s")
        return self

    def predict(self, X):
        return self.model_.predict(X)


class CatBoostDFRegressor(RegressorMixin, BaseEstimator):
    _estimator_type = "regressor"

    def __init__(self, cat_features, random_state=42, enabled=True, verbose_every=100):
        self.cat_features = tuple(cat_features)
        self.random_state = random_state
        self.enabled = enabled
        self.verbose_every = verbose_every

    def fit(self, X, y):
        if self.enabled:
            print(f"  [Fit:catboost] start | rows={len(X)}")
        t0 = time.perf_counter()
        self.model_ = CatBoostRegressor(
            loss_function="MAE",
            random_seed=self.random_state,
            verbose=self.verbose_every if self.enabled else False,
        )
        self.model_.fit(X, y, cat_features=list(self.cat_features))
        if self.enabled:
            print(f"  [Fit:catboost] done in {time.perf_counter() - t0:.2f}s")
        return self

    def predict(self, X):
        return self.model_.predict(X)
