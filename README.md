# Treal Workforce Suite

A comprehensive workforce management application built with React, TypeScript, Express, and PostgreSQL.

## Features

- ✅ **Authentication** - Secure JWT-based user authentication
- ✅ **Employee Management** - Complete employee profiles and directory
- ✅ **Attendance Tracking** - Clock in/out with GPS location
- ✅ **Shift Management** - Shift templates and scheduling
- ✅ **Leave Management** - Leave requests and balance tracking
- ✅ **Expense Management** - Expense claims and budget tracking
- ✅ **Reports & Analytics** - Comprehensive workforce analytics
- ✅ **PostgreSQL Database** - Full database schema with automatic migrations
- ✅ **REST API** - Complete backend API with Express.js

## Quick Start

### Option 1: Docker (Recommended - Easiest)

**Prerequisites**: Docker Desktop installed and running

1. **Start all services with Docker:**
   ```bash
   docker-compose up --build
   ```

2. **Access the application:**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3001
   - Login with: `john.doe@workforce.com` / `password123`

3. **That's it!** The database is automatically set up and seeded with sample data.

For detailed Docker instructions, see [DOCKER_SETUP.md](./DOCKER_SETUP.md).

### Option 2: Local Development

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Set Up PostgreSQL**
   - Install PostgreSQL 14+ on your system
   - Create a database: `CREATE DATABASE workforce;`
   - See [POSTGRESQL_SETUP.md](./POSTGRESQL_SETUP.md) for detailed instructions

3. **Configure Environment Variables**
   
   Create a `.env` file in the root:
   ```env
   # Database
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=workforce
   DB_USER=postgres
   DB_PASSWORD=your_password
   
   # JWT Secret
   JWT_SECRET=your-super-secret-jwt-key-change-in-production
   
   # Server
   PORT=3001
   
   # Frontend API URL
   VITE_API_URL=http://localhost:3001/api
   ```

4. **Run the Application**
   
   Start both backend and frontend:
   ```bash
   npm run dev:all
   ```
   
   Or separately:
   ```bash
   # Terminal 1: Backend (migrations run automatically)
   npm run dev:server
   
   # Terminal 2: Frontend
   npm run dev
   ```

5. **Seed Database (Optional)**
   ```bash
   npm run seed
   ```

6. **Sign Up & Login**
   - Visit `http://localhost:5173`
   - Create an account or use seeded credentials: `john.doe@workforce.com` / `password123`

For detailed setup instructions, see [POSTGRESQL_SETUP.md](./POSTGRESQL_SETUP.md).

## Development

### Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   - Copy `.env.example` to `.env`
   - Configure database and JWT secret

3. **Start development servers:**
   ```bash
   # Start both frontend and backend
   npm run dev:all
   
   # Or separately:
   npm run dev:server  # Backend
   npm run dev         # Frontend
   ```

4. **Seed database (optional):**
   ```bash
   npm run seed
   ```

### Docker Development

See [DOCKER_SETUP.md](./DOCKER_SETUP.md) for complete Docker instructions.

```bash
docker-compose up --build
```

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Deployment

### Production Build

```bash
# Build frontend
npm run build

# Build backend
npm run build:server

# Start production server
npm run start:server
```

### Docker Production

For production deployment with Docker, see [DOCKER_SETUP.md](./DOCKER_SETUP.md).

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is proprietary software.
