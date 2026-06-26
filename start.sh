#!/bin/bash
# Lance BioLens complet — backend Python + frontend Vite + ouvre Chrome

echo "🚀 Démarrage BioLens..."

# Tuer les anciens processus
pkill -f "uvicorn main:app" 2>/dev/null
pkill -f "vite" 2>/dev/null
sleep 1

# Backend Python
cd "$(dirname "$0")/backend"
source .venv/bin/activate 2>/dev/null || true
uvicorn main:app --host 0.0.0.0 --port 8000 --reload > /tmp/biolens-backend.log 2>&1 &
echo "✅ Backend Python démarré (port 8000)"

# Frontend Vite
cd "$(dirname "$0")"
npm run dev > /tmp/biolens-frontend.log 2>&1 &
sleep 3

# Ouvrir Chrome (pas Safari)
open -a "Google Chrome" "http://localhost:5173"
echo "✅ Chrome ouvert sur http://localhost:5173"
echo ""
echo "HMR actif — les changements s'appliquent automatiquement dans Chrome."
