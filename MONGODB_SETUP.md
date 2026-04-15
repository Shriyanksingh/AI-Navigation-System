# MongoDB & Authentication Setup Guide

## Quick Start Options

### Option 1: Use Docker (Easiest)
```bash
# If you have Docker installed
docker run -d -p 27017:27017 --name ai-nav-mongodb mongo

# In backend folder, create .env file:
echo "MONGODB_URI=mongodb://localhost:27017/ai_nav" > .env
```

### Option 2: Local MongoDB Installation (Windows)

1. **Download MongoDB Community**
   - Visit: https://www.mongodb.com/try/download/community
   - Download MongoDB Community Server for Windows
   - Run the installer (msi file)

2. **Start MongoDB Service**
   - Open PowerShell as Administrator
   - Run: `net start MongoDB`
   - Or use MongoDB Compass GUI (installed automatically)

3. **Configure Backend**
   - Create `.env` file in `backend/` folder
   - Add: `MONGODB_URI=mongodb://localhost:27017/ai_nav`

### Option 3: MongoDB Atlas (Cloud - Recommended)

1. **Sign Up**
   - Go to: https://www.mongodb.com/cloud/atlas
   - Sign up for free account
   - Create a new cluster (Free tier available)

2. **Get Connection String**
   - Go to Cluster → Connect
   - Choose "Connect your application"
   - Copy connection string format:
     ```
     mongodb+srv://username:password@cluster.mongodb.net/ai_nav?retryWrites=true&w=majority
     ```

3. **Configure Backend**
   - Create `.env` file in `backend/` folder
   - Add your connection string:
     ```
     MONGODB_URI=mongodb+srv://your:password@cluster.mongodb.net/ai_nav?retryWrites=true&w=majority
     JWT_SECRET=your-super-secret-key-change-this
     ```

## Backend .env Configuration

Create a file `backend/.env`:

```env
PORT=3000
ML_ENGINE_BASE=http://localhost:8001
MONGODB_URI=mongodb://localhost:27017/ai_nav
JWT_SECRET=your-secret-key-min-16-chars-recommended
```

## Frontend Usage

### Navigation
1. **Without Account**: Click "Try Demo" for limited demo features
   - Uses demo_user_1/demo_user_2
   - Starred routes won't be saved

2. **Create Account**: 
   - Username: Pick any username (3+ chars)
   - Password: Min 6 characters
   - Email: Optional
   - Click "Create Account"

3. **Login**: 
   - Enter username and password
   - Click "Login"
   - Token saved in browser localStorage

4. **Logout**: 
   - Click "Logout" button in top-right
   - Clears token from localStorage

## API Endpoints

### Authentication
- `POST /api/auth/register` - Create new user
  ```json
  {
    "username": "john_doe",
    "email": "john@example.com",
    "password": "password123",
    "confirmPassword": "password123"
  }
  ```

- `POST /api/auth/login` - Login user
  ```json
  {
    "username": "john_doe",
    "password": "password123"
  }
  ```

- `GET /api/auth/profile` - Get user profile (requires auth token)

### User Preferences (requires authentication)
- `GET /api/users/{userId}` - Get preferences
- `POST /api/users/{userId}` - Update preferences
- `POST /api/users/{userId}/starred-routes` - Save favorite route
- `GET /api/users/{userId}/starred-routes` - List starred routes
- `DELETE /api/users/{userId}/starred-routes/{routeId}` - Remove favorite

## Headers for Authenticated Requests

When making requests to protected endpoints, include:
```
Authorization: Bearer {token}
```

Example using curl:
```bash
curl -H "Authorization: Bearer your-token-here" \
  http://localhost:3000/api/auth/profile
```

## Database Structure

```
MongoDB Database: ai_nav
├── users (User accounts)
│   ├── username (unique)
│   ├── email
│   ├── password (hashed with bcrypt)
│   ├── createdAt
│   └── updatedAt
│
└── userpreferences (User routes & settings)
    ├── userId (linked to user)
    ├── avoidsTolls
    ├── speedWeight
    ├── starredRoutes [] (array of route objects)
    └── updatedAt
```

## Troubleshooting

### "Could not connect to MongoDB"
- Check MongoDB is running (docker ps or net start MongoDB)
- Verify MONGODB_URI in .env matches your setup
- Check network if using MongoDB Atlas

### "Invalid token"
- Token may have expired (7 days)
- Clear browser localStorage and login again
- Check JWT_SECRET is consistent between requests

### "Username already taken"
- Try a different username (they're unique per instance)
- Or use a different email if using MongoDB Atlas

## Security Notes

- **Development**: Default JWT_SECRET provided
- **Production**: Change JWT_SECRET to strong random string
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- Passwords are hashed with bcrypt (never stored as plain text)
- Tokens auto-expire after 7 days
- Always use HTTPS in production

## Next Steps

1. Start MongoDB (any option above)
2. Create `.env` in backend folder
3. Start backend: `npm start`
4. Start frontend: `npm run dev`
5. Visit http://localhost:5173
6. Register new account or use demo
7. Star your favorite routes!
