#!/bin/bash
# macOS: double-click to preview the site with the bundled server (supports video streaming in Safari).
cd "$(dirname "$0")"
python3 serve.py 8000 &
sleep 1
open "http://localhost:8000/"
wait
