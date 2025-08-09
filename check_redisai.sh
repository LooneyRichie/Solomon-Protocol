#!/bin/bash
# Check if RedisAI is running on port 6381, start if not

PORT=6381
CONTAINER_NAME=redisai-solomon
IMAGE=redislabs/redisai:latest

# Check if RedisAI container exists
EXISTS=$(docker ps -a --filter "name=$CONTAINER_NAME" -q)
RUNNING=$(docker ps --filter "name=$CONTAINER_NAME" --filter "status=running" -q)

if [ -n "$EXISTS" ] && [ -z "$RUNNING" ]; then
  echo "RedisAI container $CONTAINER_NAME exists but is not running. Removing..."
  docker rm $CONTAINER_NAME
fi

if [ -n "$RUNNING" ]; then
  echo "RedisAI container $CONTAINER_NAME is already running on port $PORT."
else
  echo "RedisAI is not running. Starting container $CONTAINER_NAME on port $PORT..."
  docker run -d --name $CONTAINER_NAME -p $PORT:6379 $IMAGE
fi
