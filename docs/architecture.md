# Arhitectură și Decizii Tehnice (M1)

## Vedere de ansamblu
- **Frontend (`client/`):** React 19 + Vite (`5173`), comunică prin HTTP (`fetch`) cu API-ul Express (`4000`) și se poate conecta la WebSocket (`/ws?token=...`).
- **Backend (`server/`):**
  - `config/` — încărcare variabile de mediu (`env.js`) și conexiune Sequelize (`database.js`).
  - `models/` — `User`, `Project`, `ProjectMember`, `Board`, `Column`, `Task`, `Comment`, `TaskHistory`.
  - `domain/taskStateMachine.js` — regulile pure de tranziție și permisiuni pe stări.
  - `middleware/auth.js` — verificare JWT, apartenență la proiect (`requireProjectMember`) și rol (`requireProjectRole`).
  - `routes/` — endpoint-urile REST (`health`, `auth`, `projects`, `tasks`).
  - `server.js` — server HTTP comun pentru Express și `ws` (`/ws`), cu `rtmHub` care difuzează evenimente doar către socket-urile membrilor proiectului respectiv.

## Decizii cheie
- **JavaScript ESM (`"type": "module"`)** pe întreg proiectul pentru consistență la importuri și testare.
- **Optimistic concurrency (`version`)** pe `Task` pentru a preveni suprascrierile silențioase între doi utilizatori care editează simultan aceeași sarcină.
- **Jurnal de tranziții (`TaskHistory`)** creat în aceeași tranzacție cu schimbarea stării pentru auditabilitate.