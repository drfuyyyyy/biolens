#!/bin/bash
pkill -f "uvicorn main:app" 2>/dev/null
pkill -f "vite" 2>/dev/null
rm -f /tmp/biolens-pids.txt
echo "BioLens arrêté."
