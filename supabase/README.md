# Supabase Database Setup

This directory contains the database schema and migrations for the Treal Workforce Suite application.

## Prerequisites

1. A Supabase account and project
2. Supabase CLI installed (optional, for local development)

## Setup Instructions

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Note your project URL and anon key

### 2. Set Environment Variables

Create a `.env` file in the root of your project:

```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
```

### 3. Run the Migration

#### Option A: Using Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Copy the contents of `migrations/001_initial_schema.sql`
4. Paste and run the SQL in the SQL Editor

#### Option B: Using Supabase CLI

```bash
# Link your project
supabase link --project-ref your-project-ref

# Run migrations
supabase db push
```

### 4. Verify Tables

After running the migration, verify that the following tables were created:

- `employees`
- `shift_templates`
- `shifts`
- `attendance`
- `leave_types`
- `leave_balances`
- `leave_requests`
- `expense_categories`
- `expenses`
- `punch_records`

### 5. Test Authentication

1. Sign up a new user through the application
2. Check the `auth.users` table in Supabase to verify the user was created
3. Create an employee record linked to the user

## Database Schema Overview

### Core Tables

- **employees**: Employee profiles linked to auth users
- **shifts**: Employee shift assignments
- **attendance**: Daily attendance records
- **leave_requests**: Leave applications
- **expenses**: Expense claims
- **punch_records**: Clock in/out records

### Security

All tables have Row Level Security (RLS) enabled with policies that:
- Allow users to view all records (for admin purposes)
- Restrict inserts/updates to their own records
- Ensure data isolation between users

## Next Steps

1. Create your first employee record linked to your auth user
2. Test the authentication flow
3. Start using the application features

## Troubleshooting

### Migration Errors

If you encounter errors during migration:
1. Check that all required extensions are enabled
2. Verify that you have the necessary permissions
3. Ensure no conflicting tables exist

### RLS Policy Issues

If you can't access data:
1. Check that RLS policies are correctly applied
2. Verify your user is authenticated
3. Check the policy conditions match your use case
