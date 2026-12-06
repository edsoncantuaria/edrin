#!/bin/sh
set -e

mkdir -p /data

# BRIO_SECRET aleatoria na primeira subida, persistida no volume; nunca vai para o git
if [ -z "${BRIO_SECRET:-}" ]; then
    SECRET_FILE="${DEMO_KEY_FILE:-/data/brio_secret.txt}"
    if [ -f "$SECRET_FILE" ]; then
        BRIO_SECRET="$(cat "$SECRET_FILE")"
    else
        umask 077
        head -c 32 /dev/urandom | base64 > "$SECRET_FILE"
        BRIO_SECRET="$(cat "$SECRET_FILE")"
    fi
    export BRIO_SECRET
fi

# Demo sem SMTP: e-mails (codigo de assinatura) vao para o outbox em arquivo
export BRIO_MAIL_LOG="${BRIO_MAIL_LOG:-1}"
export BRIO_OUTBOX="${BRIO_OUTBOX:-/data/outbox.log}"

node server.js &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null' TERM INT

wait_up() {
    i=0
    while [ "$i" -lt 120 ]; do
        if wget -qO- "http://127.0.0.1:${PORT:-3000}/health" >/dev/null 2>&1; then
            return 0
        fi
        i=$((i + 1))
        sleep 1
    done
    return 1
}

seed_demo() {
    tentativa=1
    while [ "$tentativa" -le 3 ]; do
        if BASE_URL="http://127.0.0.1:${PORT:-3000}" BRIO_DB="$BRIO_DB" BRIO_OUTBOX="$BRIO_OUTBOX" \
            node scripts/seed.mjs; then
            return 0
        fi
        echo "[demo-seed] tentativa $tentativa falhou; tentando de novo em 65s"
        sleep 65
        tentativa=$((tentativa + 1))
    done
    return 1
}

if [ "${BRIO_SEED_DEMO:-true}" = "true" ]; then
    if wait_up; then
        seed_demo || echo "[demo-seed] falhou; a demo segue com o que ja ha no banco"
    fi
fi

# Reset periodico da demo: limpa os dados e semeia de novo sem derrubar o servidor.
# DEMO_RESET_HOURS controla o intervalo (padrao 6h, aceita fracao p/ teste); 0 desliga o laco.
HOURS="${DEMO_RESET_HOURS:-6}"
case "$HOURS" in ''|*[!0-9.]*) HOURS=6 ;; esac
if awk -v h="$HOURS" 'BEGIN{exit !(h+0 > 0)}'; then
    (
        while true; do
            sleep "$(awk -v h="$HOURS" 'BEGIN{s=h*3600; printf "%d", (s<10 ? 10 : s)}')"
            echo "[demo-reset] $(date -u '+%Y-%m-%dT%H:%M:%SZ') recriando os dados de demonstracao"
            if node docker/demo-wipe.mjs && seed_demo; then
                echo "[demo-reset] demonstracao recriada"
            else
                echo "[demo-reset] falhou; os dados atuais foram mantidos"
            fi
        done
    ) &
fi

wait "$SERVER"
