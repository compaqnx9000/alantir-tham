#!/usr/bin/env bash
set -e

BASE="${BASE:-http://localhost:4000}"

echo "== Health check =="
curl -fsS "$BASE/health" | jq .

echo "== Login =="
TOKEN=$(curl -fsS -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.token')

echo "Token: ${TOKEN:0:20}..."

echo "== Areas =="
curl -fsS "$BASE/api/areas" -H "Authorization: Bearer $TOKEN" | jq 'length'

echo "== Tracks =="
curl -fsS "$BASE/api/tracks" -H "Authorization: Bearer $TOKEN" | jq 'length'

echo "== Graph =="
curl -fsS "$BASE/api/graph" -H "Authorization: Bearer $TOKEN" | jq '.nodes | length'

echo "== Metrics =="
curl -fsS "$BASE/metrics" | head -n 5

echo "All smoke tests passed."
