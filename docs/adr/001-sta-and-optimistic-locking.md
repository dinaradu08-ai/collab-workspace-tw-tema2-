# ADR-001: State Machine (STA) și Optimistic Locking

- **Status:** Accepted
- **Context:** Mutările concurente de sarcini pot produce stări invalide sau suprascrieri tăcute.
- **Decizie:** Validăm tranzițiile și rolurile (ex. `LEAD` pentru `IN_REVIEW -> DONE`) în `taskStateMachine.js` (`422` la tranziții interzise) și aplicăm control optimist prin câmpul `version` (`409 Conflict` la versiune depășită).
- **Consecințe:** Consistență strictă pe backend; clientul trebuie să reîncarce board-ul la `409`.