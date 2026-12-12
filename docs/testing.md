# Plan de Testare Automatizată și Încărcare (M1)

- **Teste unitare (`taskStateMachine.js`):** tranziții permise vs. interzise, restricția `LEAD` pe `IN_REVIEW -> DONE`, stări invalide și cereri idempotente pe aceeași stare.
- **Teste de integrare API (Express + SQLite de test):** login (`200`/`401`), acces autorizat vs. `403` pentru non-membri, creare proiect/task, paginare/filtrare/sortare pe `/tasks`, conflict `409` la `version` neactualizat și istoric în `TaskHistory`.
- **Teste Real-Time (`ws`):** conectare respinsă fără token valid și primire evenimente doar de către membrii proiectului.
- **Praguri țintă:** >70% acoperire linii/instrucțiuni și >60% ramuri, plus rulare de test de încărcare pe rutele principale.