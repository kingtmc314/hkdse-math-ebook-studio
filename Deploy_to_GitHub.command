#!/bin/bash
set -e
cd "$(dirname "$0")"
GH_BIN="$HOME/.local/bin/gh"
if [ ! -x "$GH_BIN" ]; then
  GH_BIN="$(command -v gh || true)"
fi
if [ -z "$GH_BIN" ]; then
  echo "GitHub CLI (gh) not found. Please install GitHub plugin or brew install gh."
  exit 1
fi

echo "=== Step 1: Checking GitHub login ==="
if ! "$GH_BIN" auth status >/dev/null 2>&1; then
  echo "Opening GitHub browser login... Follow the browser prompt to sign in!"
  "$GH_BIN" auth login -h github.com -p https -w
fi

echo "=== Step 2: Rebuilding GitHub Pages ./docs bundle (with latest Teacher notes) ==="
node build_pages.js

echo "=== Step 3: Committing any latest updates ==="
git add .
if ! git diff --cached --quiet; then
  git commit -m "chore: update HKDSE Math E-Book Studio & published notes"
fi

REPO_NAME="hkdse-math-ebook-studio"
USER_LOGIN="$("$GH_BIN" api user --jq '.login')"
echo "=== Step 4: Creating/Pushing to https://github.com/${USER_LOGIN}/${REPO_NAME} ==="
if ! git remote get-url origin >/dev/null 2>&1; then
  if "$GH_BIN" repo view "${USER_LOGIN}/${REPO_NAME}" >/dev/null 2>&1; then
    git remote add origin "https://github.com/${USER_LOGIN}/${REPO_NAME}.git"
  else
    "$GH_BIN" repo create "$REPO_NAME" --public --source=. --remote=origin --description="HKDSE Math E-Book Studio (M0 & M2) with Interactive Labs and Teacher/Student Authorization"
  fi
fi

git push -u origin main

echo "=== Step 5: Enabling GitHub Pages (branch: main, folder: /docs) ==="
"$GH_BIN" api -X POST "repos/${USER_LOGIN}/${REPO_NAME}/pages" \
  -f "source[branch]=main" -f "source[path]=/docs" >/dev/null 2>&1 || \
"$GH_BIN" api -X PUT "repos/${USER_LOGIN}/${REPO_NAME}/pages" \
  -f "source[branch]=main" -f "source[path]=/docs" >/dev/null 2>&1 || true

PAGES_URL="https://${USER_LOGIN}.github.io/${REPO_NAME}/"
echo ""
echo "🎉 DEPLOYED SUCCESSFULLY!"
echo "   Repo:       https://github.com/${USER_LOGIN}/${REPO_NAME}"
echo "   Live Site:  ${PAGES_URL}"
echo "   (GitHub Pages takes ~1-3 minutes on first build to go live.)"
open "${PAGES_URL}" || true
