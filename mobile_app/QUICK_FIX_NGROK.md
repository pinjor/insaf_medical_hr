# Quick Fix: Use ngrok to Bypass Firewall

## Problem
Windows Firewall is blocking POST requests from your phone to the server, even though GET requests work.

## Solution: Use ngrok (2 minutes)

### Step 1: Download ngrok
1. Go to: https://ngrok.com/download
2. Download Windows version
3. Extract `ngrok.exe` to a folder (e.g., `C:\ngrok`)

### Step 2: Sign up (free)
1. Go to: https://dashboard.ngrok.com/signup
2. Create free account
3. Get your authtoken from dashboard

### Step 3: Configure ngrok
```powershell
# Add ngrok to PATH or use full path
cd C:\ngrok
.\ngrok config add-authtoken YOUR_AUTH_TOKEN
```

### Step 4: Start ngrok tunnel
```powershell
ngrok http 3001
```

You'll see:
```
Forwarding   https://abc123.ngrok-free.app -> http://localhost:3001
```

### Step 5: Update mobile app
1. Copy the https URL (e.g., `https://abc123.ngrok-free.app`)
2. Update `mobile_app/lib/core/constants/api_constants.dart`:
   ```dart
   static const String baseUrl = 'https://abc123.ngrok-free.app/api';
   ```
3. Hot restart the app (not just hot reload)
4. Try login again!

## Why This Works
- ngrok creates a secure tunnel
- Bypasses all firewalls
- Works from anywhere (even different networks)
- HTTPS encrypted connection

## Keep ngrok Running
- Keep the ngrok terminal open while testing
- The URL changes each time you restart ngrok (unless you have a paid plan)
- Update the mobile app URL if you restart ngrok
