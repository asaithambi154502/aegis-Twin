# 14. Reproduction Instructions

1. **Checkout Audit Branch:**
   ```bash
   git checkout audit-technical-corrections
   ```
2. **Install Node & Python Dependencies:**
   ```bash
   pnpm install
   pip install numpy pandas scipy scikit-learn xgboost lightgbm imbalanced-learn joblib openpyxl pytest
   ```
3. **Retrain & Verify ML Artifacts (Optional — artifacts already committed):**
   ```bash
   python engine/ml/train_hybrid_ensemble.py
   python engine/ml/train_p004_hypotension.py
   ```
4. **Run Complete Single-Command Quality Gate:**
   ```bash
   pnpm run validate:all
   ```
   This executes `tsc --noEmit`, `vitest run --coverage`, `python -m compileall engine/ml`, `pytest engine/ml/test_ml_pipeline.py`, `python engine/ml/infer.py --test`, and `vite build && esbuild`.
