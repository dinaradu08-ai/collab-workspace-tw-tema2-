# Pachet RTM (Real-Time) — Analiză și Alternative

## Alegere curentă: `ws`
Folosim `ws` atașat direct pe instanța `http.Server` Express la ruta `/ws`, cu autentificare prin JWT și filtrare în memorie după `allowedProjectIds` per conexiune.

## Alternative evaluate
1. **Socket.IO:** oferă reconectare automată, rooms și fallback la long-polling, dar adaugă protocol propriu și overhead suplimentar față de un hub `ws` direct, suficient pentru cerințele workspace-ului.
2. **Server-Sent Events (SSE):** simplu pentru flux unidirecțional server -> client peste HTTP, dar mai puțin flexibil dacă ulterior dorim mesaje bidirecționale directe pe socket.
3. **Polling HTTP periodic:** ușor de implementat, dar introduce latență și cereri inutile când board-ul este inactiv.