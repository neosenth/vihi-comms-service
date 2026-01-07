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

# Start Kafka
echo "🔧 Starting Kafka..."
docker compose -f dockercompose.yaml up -d kafka

if [ $? -ne 0 ]; then
    echo "❌ Failed to start Kafka"
    exit 1
fi

echo "✅ Kafka container started"
echo ""

# Wait for Kafka to be healthy
echo "⏳ Waiting for Kafka to be ready..."
for i in {1..30}; do
    if docker exec vihi-kafka kafka-broker-api-versions --bootstrap-server localhost:9092 > /dev/null 2>&1; then
        echo "✅ Kafka is healthy!"
        break
    fi

    if [ $i -eq 30 ]; then
        echo "❌ Kafka failed to become healthy"
        echo "📋 Check logs with: npm run docker:logs"
        exit 1
    fi

    echo "  Attempt $i/30..."
    sleep 2
done

echo ""
echo "📋 Creating required Kafka topics..."

# Create email-notifications topic
docker exec vihi-kafka kafka-topics --bootstrap-server localhost:9092 \
  --create --topic email-notifications \
  --partitions 1 --replication-factor 1 \
  --if-not-exists > /dev/null 2>&1

if [ $? -eq 0 ]; then
    echo "  ✓ email-notifications topic ready"
else
    echo "  ⚠️  email-notifications topic might already exist"
fi

# Create otp-notifications topic
docker exec vihi-kafka kafka-topics --bootstrap-server localhost:9092 \
  --create --topic otp-notifications \
  --partitions 1 --replication-factor 1 \
  --if-not-exists > /dev/null 2>&1

if [ $? -eq 0 ]; then
    echo "  ✓ otp-notifications topic ready"
else
    echo "  ⚠️  otp-notifications topic might already exist"
fi

echo ""
echo "🎉 All services are ready!"
echo ""
echo "📝 Starting the consumer service..."
echo "   Press Ctrl+C to stop"
echo ""

# Start the consumer service
npm run dev
