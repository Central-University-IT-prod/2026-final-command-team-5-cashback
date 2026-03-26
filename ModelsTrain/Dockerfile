FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# OpenMP runtime required by LightGBM/XGBoost/scikit-learn
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements-service.txt /app/requirements-service.txt
# Main deps (xgboost-cpu avoids ~294 MB nvidia-nccl-cu12)
RUN pip install --no-cache-dir -r /app/requirements-service.txt
# CatBoost without graphviz/matplotlib/plotly (inference only)
RUN pip install --no-cache-dir --no-deps catboost
# Force scikit-learn 1.7.x so loaded pipelines (SimpleImputer from 1.7.2) match runtime; 1.8+ uses _fill_dtype and breaks
RUN pip install --no-cache-dir "scikit-learn>=1.7,<1.8"

COPY . /app

EXPOSE 8000

CMD ["uvicorn", "service.main:app", "--host", "0.0.0.0", "--port", "8000"]
