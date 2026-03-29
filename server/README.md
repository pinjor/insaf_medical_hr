# Backend Server

Express.js REST API server with PostgreSQL database.

## Structure

```
server/
├── index.ts              # Main server entry point
├── db/
│   ├── connection.ts     # PostgreSQL connection pool
│   └── migrate.ts        # Automatic migration runner
├── middleware/
│   └── auth.ts           # JWT authentication middleware
├── routes/
│   ├── auth.ts           # Authentication routes
│   ├── employees.ts      # Employee CRUD routes
│   ├── attendance.ts     # Attendance routes
│   ├── shifts.ts        # Shift routes
│   ├── leave.ts         # Leave management routes
│   └── expenses.ts      # Expense routes
└── migrations/
    └── 001_initial_schema.sql  # Database schema
```

## Running the Server

### Development
```bash
npm run dev:server
```

### Production
```bash
npm run build:server
npm run start:server
```

## Automatic Migrations

Migrations run automatically when the server starts:
1. Checks `schema_migrations` table
2. Finds all `.sql` files in `migrations/` directory
3. Runs only pending migrations
4. Tracks executed migrations

## API Endpoints

All endpoints are prefixed with `/api`:

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (requires auth)

### Employees
- `GET /api/employees` - Get all employees
- `GET /api/employees/:id` - Get employee by ID
- `GET /api/employees/user/:userId` - Get employee by user ID
- `POST /api/employees` - Create employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee
- `GET /api/employees/search/:query` - Search employees

### Attendance
- `GET /api/attendance/date/:date` - Get attendance for date
- `GET /api/attendance/employee/:employeeId` - Get employee attendance
- `POST /api/attendance/clock-in` - Clock in
- `POST /api/attendance/clock-out` - Clock out
- `GET /api/attendance/punch-records/:employeeId` - Get punch records

### Shifts
- `GET /api/shifts/templates` - Get shift templates
- `GET /api/shifts` - Get shifts (query: startDate, endDate)
- `GET /api/shifts/employee/:employeeId` - Get employee shifts
- `POST /api/shifts` - Create shift

### Leave
- `GET /api/leave/types` - Get leave types
- `GET /api/leave/balance/:employeeId` - Get leave balance
- `GET /api/leave/requests` - Get leave requests (query: employeeId, status)
- `POST /api/leave/requests` - Create leave request
- `PUT /api/leave/requests/:id/status` - Update request status

### Expenses
- `GET /api/expenses/categories` - Get expense categories
- `GET /api/expenses` - Get expenses (query: employeeId, status)
- `POST /api/expenses` - Create expense
- `PUT /api/expenses/:id/status` - Update expense status

## Environment Variables

Required in `.env`:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your-secret-key-min-32-chars
PORT=3001
```

## Database Connection

Uses connection pooling:
- Max connections: 20
- Idle timeout: 30 seconds
- Connection timeout: 2 seconds

## Authentication

JWT-based authentication:
- Tokens expire after 7 days
- Secret key from `JWT_SECRET` env variable
- Protected routes use `authenticate` middleware

## Error Handling

All routes return JSON:
- Success: `200` or `201` with data
- Error: `400`, `401`, `404`, `500` with error message

## Development

The server uses `tsx` for TypeScript execution in development:
- Hot reload on file changes
- TypeScript compilation on the fly
- No build step required
