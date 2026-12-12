# Cerințe Funcționale și Non-Funcționale (M1)

## Roluri și permisiuni
- **Utilizator autentificat (`JWT`):** acces la `/api/auth/me` și la lista proiectelor proprii.
- **Membru de proiect (`MEMBER`):** poate vizualiza board-ul, crea sarcini, adăuga comentarii, muta sarcini pe tranzițiile permise membrelor și primi evenimente WebSocket doar pentru proiectele în care este membru.
- **Coordonator de proiect (`LEAD`):** are toate drepturile unui `MEMBER`, plus aprobarea trecerii din `IN_REVIEW` în `DONE` și ștergerea proiectului.
- **Non-membru:** primește `403 Forbidden` la accesarea resurselor unui proiect din care nu face parte și nu primește evenimente WebSocket din acel proiect.

## Fluxuri principale și reguli de domeniu
- **Autentificare:** `POST /api/auth/login` și `GET /api/auth/me`.
- **Proiecte și board:** `GET /api/projects`, `POST /api/projects` (creează tranzacțional proiectul, rolul `LEAD`, board-ul și cele 4 coloane), `GET /api/projects/:projectId/board`, `DELETE /api/projects/:projectId` (doar `LEAD`).
- **Sarcini (`STA` + concurență):** `GET /api/boards/:boardId/tasks` (filtrare, sortare, paginare), `POST /api/boards/:boardId/tasks`, `PATCH /api/tasks/:taskId` (validare tranziție `STA`, verificare rol `LEAD` pentru `IN_REVIEW -> DONE`, idempotență la aceeași stare, control `version` -> `409` la conflict).
- **Colaborare și istoric:** `GET /api/tasks/:taskId/history` și `POST /api/tasks/:taskId/comments`.

## Cerințe non-funcționale
- Persistență relațională în SQLite prin Sequelize cu integritate referențială și tranzacții la operații multi-pas.
- Izolare strictă a datelor pe membrii proiectului în REST și WebSocket.
- Acoperire țintă la testare automată (>70% linii/instrucțiuni, >60% ramuri) și verificare de performanță/încărcare.