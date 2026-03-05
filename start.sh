#!/bin/bash

echo "🚀 Starting VIHI Communication Service..."
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running!"
    echo "👉 Please start Docker Desktop and run this script again"
    exit 1
fi

echo "✅ Docker is running"
echo ""

# Start NATS
echo "🔧 Starting NATS..."
docker compose -f dockercompose.yaml up -d nats

if [ $? -ne 0 ]; then
    echo "❌ Failed to start NATS"
    exit 1
fi

echo "✅ NATS container started"
echo ""

# Wait for NATS to be healthy
echo "⏳ Waiting for NATS to be ready..."
for i in {1..30}; do
    if docker exec vihi-nats nats server check --server nats://localhost:4222 > /dev/null 2>&1; then
        echo "✅ NATS is healthy!"
        break
    fi

    if [ $i -eq 30 ]; then
        echo "❌ NATS failed to become healthy"
        echo "📋 Check logs with: npm run docker:logs"
        exit 1
    fi

    echo "  Attempt $i/30..."
    sleep 2
done

echo ""
echo "📋 Ensuring required JetStream stream exists..."
docker exec vihi-nats nats --server nats://localhost:4222 stream add NOTIFICATION_COMMANDS \
  --subjects "vihi.notification.email.commands.v1" "vihi.notification.sms.commands.v1" \
  --storage file --retention limits --defaults > /dev/null 2>&1 || true
echo "  ✓ NOTIFICATION_COMMANDS stream ready"

echo ""
echo "🎉 All services are ready!"
echo ""
echo "📝 Starting the consumer service..."
echo "   Press Ctrl+C to stop"
echo ""

# Start the consumer service
npm run dev
