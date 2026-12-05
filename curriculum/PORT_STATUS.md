# React port status (gates the daily lesson routine)

React port: LIVE and verified

- Verified: 2026-12-05 17:41 CST, commit e871e64be03c4a1ae30b85f1b0544a19ff939417 (snydergj/ladder-logic-trainer, main).
- Stack: React 19 + Vite 7. Live at https://snydergj.github.io/ladder-logic-trainer/ (GitHub Pages, source "GitHub Actions", build_type workflow).
- Live check: `APP_URL=https://snydergj.github.io/ladder-logic-trainer/ node tests/verify.cjs` → ALL VERIFICATION CHECKS PASSED (321 browser checks; plus 9 content checks in `npm run test:content`). Deep links checked on fresh loads and as in-app hash changes: #home, #lesson/1, #lesson/1/s/1, /s/12, /s/flip, /s/stop-wiring, /s/13, /s/outputs, /s/recap, #lesson/1/quiz, #lesson/1/build (locked → quiz; passed → simulator), #glossary, #glossary/xic, #glossary/snubber, #seal, #horn, #l1-lamp, unknown → #home.
- Deploys: `.github/workflows/deploy.yml` runs on every push to `main`. Pushes made through the GitHub connector (push_files / delete_file) DO start it (event `push`, run 47583532003 started 12 s after the push). If a run ever does not start within ~1 minute, run it by hand: connector `actions_run_trigger` → `run_workflow`, workflow `deploy.yml`, ref `main` (or Actions tab → Deploy to GitHub Pages → Run workflow).
- The daily routine may build Lesson 2 on the React version: follow `curriculum/DAILY_RUN.md` (lesson files go in `src/content/lessons/`).
