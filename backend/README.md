# Backend (Node.js + Express)

This server is the application layer that bridges the frontend with the ML engine and user profile storage.

## Run

```bash
cd backend
npm install
npm start
```

## Environment

Create a `.env` file with these values (optional):

```
PORT=3000
ML_ENGINE_BASE=http://localhost:8001
MONGODB_URI=mongodb://localhost:27017/ai_nav
```

## Endpoints

- `GET /health` - health check
- `GET /api/predictions/traffic` - proxy to ML engine
- `GET /api/predictions/parking` - proxy to ML engine
- `GET /api/predictions/departure` - departure suggestion (adds personalization)
- `GET /api/users/:userId` - read user preferences (creates defaults if missing)
- `POST /api/users/:userId` - update user preferences
