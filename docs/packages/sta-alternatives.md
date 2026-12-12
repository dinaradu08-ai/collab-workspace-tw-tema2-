# Pachet STA (State Machine) — Analiză și Alternative

## Alegere curentă: modul dedicat `server/src/domain/taskStateMachine.js`
Implementăm explicit stările (`BACKLOG`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), harta tranzițiilor valide, regula `IN_REVIEW -> DONE` rezervată rolului `LEAD` și comportamentul idempotent când starea țintă coincide cu starea curentă.

## Alternative evaluate
1. **`xstate`:** foarte puternic pentru mașini de stări complexe și ierarhice, dar introduce dependențe și concepte suplimentare peste un flux de task-uri cu 4 stări și reguli de rol.
2. **Validare directă în controller / `if-else` în rută:** rapid la început, dar greu de testat unitar izolat și predispus la duplicare între rute și UI.