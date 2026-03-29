# How to Fix "User not found" Error

## Root Cause

You're seeing "User not found" errors because:
1. You have an **old JWT token** stored in your browser's localStorage
2. This token was created **before** the database was reseeded with Bangladeshi names
3. The user ID in the token no longer exists in the database
4. The backend correctly rejects the token, but the frontend needs to clear it

## Quick Fix (Choose One)

### Option 1: Clear Browser Storage (Easiest)

1. **Open Browser Developer Tools:**
   - Press `F12` or `Ctrl + Shift + I`

2. **Go to Application/Storage Tab:**
   - Click "Local Storage"
   - Click on `http://localhost:5173` (or your frontend URL)

3. **Delete the token:**
   - Find `auth_token` key
   - Right-click and delete it
   - Or click "Clear All"

4. **Refresh the page:**
   - Press `F5` or `Ctrl + R`
   - You'll be redirected to login page

### Option 2: Use Browser Console

1. **Open Browser Console:**
   - Press `F12` → Console tab

2. **Run this command:**
   ```javascript
   localStorage.removeItem("auth_token");
   location.reload();
   ```

### Option 3: Clear All Site Data

1. **Open Browser Settings**
2. **Privacy/Security → Clear browsing data**
3. **Select "Cookies and other site data"**
4. **Clear data for localhost**
5. **Refresh the page**

## After Clearing Token

1. **You'll be redirected to login page**
2. **Login with new credentials:**
   - Email: `admin@workforce.com` or `rahman.hasan@workforce.com`
   - Password: `password123`
3. **You'll get a new token** with a valid user ID

## Prevention

The code has been updated to:
- ✅ Automatically clear invalid tokens when user not found
- ✅ Check if user exists in database during authentication
- ✅ Handle 404/401 errors gracefully
- ✅ Redirect to login when token is invalid

## Verify It's Fixed

After clearing token and logging in again:
- ✅ No more "User not found" errors
- ✅ No more 404 errors on `/api/auth/me`
- ✅ You'll see Bangladeshi names in employee list
- ✅ All features working properly
