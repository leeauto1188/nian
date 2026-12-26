#!/bin/bash
cd "$(dirname "$0")"
if [ ! -d "dist" ]; then
  npm run build
fi
open "http://127.0.0.1:3847" &
NODE_ENV=production node server/index.mjs
