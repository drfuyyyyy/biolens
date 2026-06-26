# BioLens AI — Lancer frontend + backend en même temps

Write-Host "Démarrage BioLens AI..." -ForegroundColor Cyan

# Lancer le backend Python dans une nouvelle fenêtre
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD\backend'; .\venv\Scripts\activate; uvicorn main:app --reload" -WindowStyle Normal

# Attendre 2 secondes que le backend démarre
Start-Sleep -Seconds 2

# Lancer le frontend dans la fenêtre actuelle
Write-Host "Backend démarré ! Lancement du frontend..." -ForegroundColor Green
npm run dev