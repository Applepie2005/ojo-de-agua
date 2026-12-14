#!/bin/sh
set -e

# Import bundled workflows once. They include webhookId + active:true — never activate via CLI
# before start (breaks production webhook registration). To refresh workflow JSON after an upgrade,
# remove the n8n volume: docker volume rm agrointeligente_n8n-data
# Volumes created before the rename still hold the workflows as "AgroInteligente - ...", so both names count.
WORKFLOW_PATTERN="Ojo de Agua|AgroInteligente"
MARKER="/home/node/.n8n/.agro-workflow-bundle-v3"
WORKFLOW_COUNT=$(n8n list:workflow 2>/dev/null | grep -cE "$WORKFLOW_PATTERN" || true)
if [ "$WORKFLOW_COUNT" -lt 2 ] || [ ! -f "$MARKER" ]; then
  n8n import:workflow --separate --input=/workflows || true
  touch "$MARKER"
fi

# import:workflow always deactivates; activate before start so webhooks register (needs webhookId on Webhook node).
n8n list:workflow 2>/dev/null | grep -E "$WORKFLOW_PATTERN" | while IFS='|' read -r id _name; do
  [ -n "$id" ] && n8n update:workflow --id="$id" --active=true || true
done

exec n8n start
