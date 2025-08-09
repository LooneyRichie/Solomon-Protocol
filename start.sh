#!/bin/bash
# Solomon Protocol: Start RedisAI, Backend, and Frontend

# Check and start RedisAI if needed
./check_redisai.sh

# Start backend (Express) on port 3001
echo "Starting backend server..."
npm start &
BACKEND_PID=$!
echo "Backend started on port 3001 (PID: $BACKEND_PID)"

# Wait a moment for backend to initialize
sleep 3

# Start frontend (Vite/React) on port 5173
echo "Starting frontend development server..."
npm run dev &
FRONTEND_PID=$!
echo "Frontend started on port 5173 (PID: $FRONTEND_PID)"

# Trap Ctrl+C to kill both processes
trap "kill $BACKEND_PID $FRONTEND_PID; exit" SIGINT

# Wait for both to finish
wait $BACKEND_PID $FRONTEND_PID
