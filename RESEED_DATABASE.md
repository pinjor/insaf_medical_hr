# How to Reseed Database with Bangladeshi Names

The database currently has old American names. To update it with Bangladeshi names, you need to reseed the database.

## Option 1: Using Docker (Recommended)

If you're using Docker, run:

```bash
# Stop containers
docker-compose down

# Remove volumes to clear database
docker-compose down -v

# Start containers (this will automatically run migrations and seed)
docker-compose up -d

# Or manually seed after containers are running
docker-compose exec backend npm run seed
```

## Option 2: Direct Database Connection

If you have direct access to PostgreSQL:

1. **Connect to your database:**
   ```bash
   psql -U postgres -d workforce
   ```

2. **Clear all existing data:**
   ```sql
   TRUNCATE TABLE expenses, leave_requests, leave_balances, attendance, punch_records, shifts, employees, users CASCADE;
   ```

3. **Exit psql:**
   ```sql
   \q
   ```

4. **Run the seed script:**
   ```bash
   npm run seed
   ```

## Option 3: Using Node.js directly

If npm is not in your PATH, you can:

1. **Find Node.js installation:**
   - Usually at: `C:\Program Files\nodejs\npm.cmd`

2. **Run seed using full path:**
   ```powershell
   & "C:\Program Files\nodejs\npm.cmd" run seed
   ```

3. **Or add Node.js to PATH:**
   - Add `C:\Program Files\nodejs` to your system PATH
   - Restart PowerShell
   - Then run: `npm run seed`

## Option 4: Manual SQL Script

You can also manually insert the Bangladeshi data by running this SQL in your database:

```sql
-- Clear existing data
TRUNCATE TABLE expenses, leave_requests, leave_balances, attendance, punch_records, shifts, employees, users CASCADE;

-- Then the seed script will populate with Bangladeshi names
```

After clearing, restart your backend server and it will automatically seed if `SEED_DB=true` is set in your `.env` file.

## Verify the Data

After seeding, check your database:

```sql
SELECT full_name, email, department, location FROM employees;
```

You should see names like:
- আহমেদ রহমান
- রহমান হাসান
- ফাতিমা আক্তার
- করিম উদ্দিন
- etc.

## Troubleshooting

If you still see American names:
1. Make sure you cleared the database completely
2. Check that the seed script ran successfully
3. Restart your backend server
4. Clear your browser cache and refresh
