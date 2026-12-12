# Deploy do Edrin (`edrin.edsondev.com.br`)

1. Copie `.env.example` para `deploy/.env` (`chmod 600`) e defina `BRIO_SECRET`, `BRIO_BASE_URL=https://edrin.edsondev.com.br` e `BRIO_SMTP_URL`.
2. Garanta a rede externa `docker network create vitrines-edge` (já existente na VPS).
3. Suba com `docker compose -f deploy/docker-compose.yml up -d --build`.
4. Adicione o bloco de `deploy/cloudflared.ingress.example.yml` no ingress do tunnel e valide `GET /health`.
5. Limites aplicados no compose: `mem_limit: 192m`, `memswap_limit: 192m`, `cpus: 0.25`, `pids_limit: 100`, `read_only`, `cap_drop: ALL`, `no-new-privileges`.
