# Profil de Sarcină și Estimare de Capacitate (M1)

- **Scenariu tipic:** echipă mică/medie (5–30 membri activi într-un workspace, 1–5 board-uri active), cu vârfuri la actualizări de status, comentarii și sincronizare în timp real.
- **Operații critice:**
  - Citire board și listare sarcini paginate (`GET /api/projects/:projectId/board`, `GET /api/boards/:boardId/tasks`).
  - Tranziții de stare și editări (`PATCH /api/tasks/:taskId`) cu verificare `version` și scriere în `TaskHistory`.
  - Difuzare evenimente (`TASK_CREATED`, `TASK_UPDATED`) prin `/ws` către membrii proiectului.
- **Note SQLite:** potrivit pentru dezvoltare locală și testare; la concurență mare de scriere în SQLite, tranzacțiile scurte și `busy_timeout` ajută la reducerea contenției.