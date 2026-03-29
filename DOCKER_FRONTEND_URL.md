# 🐳 Docker Frontend Access Guide

## Frontend URL

### **Primary Frontend URL:**
```
http://localhost:5173
```

## Quick Start Commands

### Start Frontend Only:
```bash
docker-compose up frontend
```

### Start All Services (Frontend + Backend + Database):
```bash
docker-compose up
```

### Start in Detached Mode (Background):
```bash
docker-compose up -d
```

### Stop All Services:
```bash
docker-compose down
```

## Service URLs

| Service | URL | Port |
|---------|-----|------|
| **Frontend** | http://localhost:5173 | 5173 |
| **Backend API** | http://localhost:3001 | 3001 |
| **Database** | localhost:5434 | 5434 |

## Important Notes

1. **Docker Desktop Required**: Make sure Docker Desktop is running before starting services

2. **API Connection**: The frontend is configured to connect to the backend at `http://localhost:3001/api`

3. **Hot Reload**: The frontend has hot reload enabled with volume mounts for development

4. **First Time Setup**: 
   - First build may take a few minutes to download dependencies
   - Use `docker-compose build` to rebuild images if needed

## Troubleshooting

### Port Already in Use:
If port 5173 is already in use, you can change it in `docker-compose.yml`:
```yaml
ports:
  - "5174:5173"  # Change host port to 5174
```
Then access at: `http://localhost:5174`

### Check Container Status:
```bash
docker-compose ps
```

### View Frontend Logs:
```bash
docker-compose logs frontend
```

### Rebuild Frontend:
```bash
docker-compose build frontend
docker-compose up frontend
```

## Access the Application

Once the frontend container is running, open your browser and navigate to:

**http://localhost:5173**

The application should load and connect to the backend API automatically.
