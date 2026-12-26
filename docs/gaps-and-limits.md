# Raport lacune și limite cunoscute

- **Coverage:** `taskStateMachine.js` la 100%, `notificationSimulator.js` la ~73% (ramurile `fetchImpl`, `rate_limit`, `error` neacoperite încă în unit tests).
- **RTM check:** 20/20 conexiuni WebSocket s-au deschis fără erori, dar `subscribedCount` / `rttMs` au rămas 0 din cauza nepotrivirii tipurilor de mesaje `SUBSCRIBED`/`PONG` în scriptul de test față de protocolul serverului.
- **Persistență & scalare:** SQLite local + cache de idempotență în memorie (`Map` cu TTL), potrivit pentru curs, nu pentru multi-instanță fără Redis/DB shared.
- **Securitate:** Auditul dependențelor (`npm audit`) indică vulnerabilități în pachete transitive; necesită actualizare planificată.