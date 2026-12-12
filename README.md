# Spațiu Colaborativ de Proiect — Tehnologii Web (2026–2027)

Aplicație full-stack realizată individual (ESM JavaScript) cu **Node.js / Express**, **Sequelize / SQLite** și **React / Vite**, incluzând:
- **RTM (Real-Time):** hub WebSocket (`/ws`) filtrat pe proiectele la care utilizatorul este membru autorizat.
- **STA (State Machine):** mașină de stări pentru sarcini (`BACKLOG`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) cu validare de tranziții, regulă de rol (`LEAD` pentru `IN_REVIEW -> DONE`), idempotență la stare identică și control de concurență prin `version` (`409 Conflict`).

## Structura repozitoriului
- `server/` — API REST Express, modele Sequelize, seed, mașină de stări și server WebSocket.
- `client/` — interfață React + Vite.
- `docs/` — specificații M1 (cerințe, arhitectură, alternative pachete, capacitate, plan de testare).

## Rulare locală
1. Copiază `.env.example` în `.env` și setează `JWT_SECRET`.
2. Instalează dependențele în `server/` și `client/`.
3. Populează baza de date SQLite:
   ```bash
   cd server && npm run seed