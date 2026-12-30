#!/bin/bash
set -e

echo "Starting database..."
docker compose up -d db

echo "Running seed scripts..."
docker compose --profile seed run --rm seeder

echo "Data import complete."
