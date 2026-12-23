#!/bin/sh
# Builds the site and pushes it to the gh-pages branch.
set -e
npm test
npm run build
touch dist/.nojekyll
url=$(git remote get-url origin); name=$(git config user.name); email=$(git config user.email)
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$email" commit -q -m "Publish site"
git push -q -f "$url" gh-pages
rm -rf .git
