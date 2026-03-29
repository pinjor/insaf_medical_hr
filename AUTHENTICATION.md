# Authentication Implementation Guide

## Overview

The application uses JWT-based authentication with a custom Express.js backend. Authentication includes login, signup, and protected routes with token-based session management.

## Architecture

### Backend Components

1. **Auth Routes** (`server/routes/auth.ts`)
   - `/api/auth/register` - User registration
   - `/api/auth/login` - User login
   - `/api/auth/me` - Get current user

2. **Auth Middleware** (`server/middleware/auth.ts`)
   - JWT token verification
   - Adds user info to request object
   - Protects API routes

### Frontend Components

1. **AuthContext** (`src/contexts/AuthContext.tsx`)
   - Provides authentication state and methods
   - Manages JWT token in localStorage
   - Handles sign in, sign up, and sign out

2. **ProtectedRoute** (`src/components/auth/ProtectedRoute.tsx`)
   - Wraps protected pages
   - Redirects to login if not authenticated
   - Shows loading state during auth check

3. **Login Page** (`src/pages/Login.tsx`)
   - Email/password login form
   - Links to signup page
   - Redirects to dashboard on success

4. **Signup Page** (`src/pages/Signup.tsx`)
   - User registration form
   - Password confirmation
   - Automatic login after signup

## Authentication Flow

```
User visits app
    ↓
Check localStorage for token
    ↓
No token → Redirect to /login
    ↓
Has token → Verify with /api/auth/me
    ↓
Invalid → Clear token, redirect to /login
    ↓
Valid → Show protected content
```

## Usage

### Accessing Auth State

```typescript
import { useAuth } from "@/contexts/AuthContext";

function MyComponent() {
  const { user, session, loading, signOut } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  if (!user) return <div>Not logged in</div>;
  
  return <div>Welcome {user.email}</div>;
}
```

### Protecting Routes

```typescript
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

<Route path="/dashboard" element={
  <ProtectedRoute>
    <Dashboard />
  </ProtectedRoute>
} />
```

### Signing Out

```typescript
const { signOut } = useAuth();

const handleLogout = async () => {
  await signOut();
  navigate("/login");
};
```

## User Data

After authentication, user data is available:

- `user.id` - User UUID
- `user.email` - User email
- `user.full_name` - Full name (set during signup)
- `user.role` - User role (default: 'employee')
- `token` - JWT token (stored in localStorage)

## Database Integration

When a user signs up:
1. User is created in `users` table with hashed password
2. JWT token is generated and returned
3. You can create an employee record linked to `user.id`

Example SQL to create employee record:

```sql
-- Get user ID first
SELECT id FROM users WHERE email = 'user@example.com';

-- Create employee record (replace USER_ID with actual ID)
INSERT INTO employees (
  user_id,
  employee_id,
  full_name,
  email,
  department,
  designation,
  status
) VALUES (
  'USER_ID_FROM_ABOVE',
  'EMP-001',
  'John Doe',
  'john@example.com',
  'Engineering',
  'Developer',
  'active'
);
```

## Security

- All API routes require JWT token authentication
- Passwords are hashed using bcryptjs (10 rounds)
- JWT tokens expire after 7 days
- Token is stored in localStorage
- API client automatically includes token in requests
- Backend validates token on every protected route

## Environment Variables

Required in `.env`:

```env
# Backend
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your-secret-key-min-32-chars
PORT=3001

# Frontend
VITE_API_URL=http://localhost:3001/api
```

## Testing Authentication

1. **Sign Up**
   - Visit `/signup`
   - Enter email, password, and full name
   - Submit form
   - Check email for verification (if enabled)

2. **Sign In**
   - Visit `/login`
   - Enter credentials
   - Should redirect to dashboard

3. **Sign Out**
   - Click user menu in header
   - Click "Logout"
   - Should redirect to login

4. **Protected Routes**
   - Try accessing `/` without logging in
   - Should redirect to `/login`
   - After login, should access normally

## Troubleshooting

### User not redirecting after login

- Check that routes are wrapped in `ProtectedRoute`
- Verify `AuthProvider` wraps the app in `App.tsx`
- Check browser console for errors

### Session not persisting

- Verify localStorage is enabled
- Check token is being saved: `localStorage.getItem('auth_token')`
- Verify JWT_SECRET is set in backend `.env`
- Check token expiration (default: 7 days)

### Can't access protected routes

- Check authentication state in browser console
- Verify user is logged in (check Header component)
- Check that `ProtectedRoute` is used correctly
