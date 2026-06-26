#!/bin/bash
# ─── BioLens AI — Script de lancement ──────────────────────────────────────
PROJECT="/Users/murgiwar/Desktop/biolens-backend 2"
BACKEND="$PROJECT/backend"
UVICORN="$BACKEND/.venv/bin/uvicorn"
LOG_BACKEND="/tmp/biolens-backend.log"
LOG_FRONTEND="/tmp/biolens-frontend.log"
URL="http://localhost:5173"

# Les apps lancées depuis Finder/AppleScript n'ont pas le PATH du Terminal.
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

NPM="$(command -v npm)"
NODE="$(command -v node)"
CURL="$(command -v curl)"

if [ -z "$NODE" ]; then
    echo "Erreur: node introuvable. PATH=$PATH"
    exit 1
fi

if [ -z "$NPM" ]; then
    echo "Erreur: npm introuvable. PATH=$PATH"
    exit 1
fi

if [ ! -x "$UVICORN" ]; then
    echo "Erreur: uvicorn introuvable ou non exécutable: $UVICORN"
    exit 1
fi

if [ -z "$CURL" ]; then
    echo "Erreur: curl introuvable. PATH=$PATH"
    exit 1
fi

# ── Arrêter les instances existantes ────────────────────────────────────────
pkill -f "uvicorn main:app" 2>/dev/null
pkill -f "vite" 2>/dev/null
sleep 0.5

# ── Backend Python ───────────────────────────────────────────────────────────
cd "$BACKEND" || exit 1
nohup "$UVICORN" main:app --host 0.0.0.0 --port 8000 --reload > "$LOG_BACKEND" 2>&1 &
BACKEND_PID=$!

# ── Frontend Vite ────────────────────────────────────────────────────────────
cd "$PROJECT" || exit 1
nohup "$NPM" run dev > "$LOG_FRONTEND" 2>&1 &
FRONTEND_PID=$!

# ── Attendre que le frontend soit prêt ───────────────────────────────────────
echo "Backend PID: $BACKEND_PID  |  Frontend PID: $FRONTEND_PID"
echo "Node: $NODE"
echo "npm: $NPM"
echo "Attente du démarrage…"
READY=0
for i in $(seq 1 45); do
    sleep 1
    if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
        echo "Erreur: le frontend s'est arrêté avant d'être prêt."
        echo "Dernières lignes frontend:"
        tail -40 "$LOG_FRONTEND"
        exit 1
    fi

    if "$CURL" -fsS "$URL" > /dev/null 2>&1; then
        echo "✓ BioLens prêt sur $URL"
        READY=1
        break
    fi
done

if [ "$READY" != "1" ]; then
    echo "Erreur: BioLens n'a pas répondu sur $URL après 45 secondes."
    echo "Dernières lignes frontend:"
    tail -40 "$LOG_FRONTEND"
    echo "Dernières lignes backend:"
    tail -40 "$LOG_BACKEND"
    exit 1
fi

# ── Ouvrir dans le navigateur ────────────────────────────────────────────────
open "$URL"

# ── Fichier PID pour le script d'arrêt ───────────────────────────────────────
echo "$BACKEND_PID $FRONTEND_PID" > /tmp/biolens-pids.txt
