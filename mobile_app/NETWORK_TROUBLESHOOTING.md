# Network Troubleshooting Guide for Mobile App

## Current Issue: Connection Timeout

The mobile app cannot connect to the backend server at `http://10.10.0.185:3001/api/auth/login`.

## Step-by-Step Diagnosis

### 1. Verify Backend Server is Running

**On your computer (where the backend should be running):**

```powershell
# Check if server is running on port 3001
netstat -ano | findstr :3001
```

**Expected output:** Should show a process listening on port 3001

**If not running, start the backend:**
```bash
cd server
npm run dev
```

You should see:
```
✅ Connected to PostgreSQL database
🚀 Server running on http://localhost:3001
```

### 2. Verify Server is Accessible Locally

**On your computer, test the server:**
```powershell
# Test from your computer
curl http://localhost:3001/api/auth/login
# Or open in browser: http://localhost:3001/api/auth/login
```

**Expected:** Should return an error about missing email/password (this is good - means server is running)

### 3. Verify Your Computer's IP Address

**On your computer (PowerShell):**
```powershell
ipconfig | findstr IPv4
```

**Check:**
- Is the IP address `10.10.0.185`? 
- If different, update `mobile_app/lib/core/constants/api_constants.dart` with the correct IP

### 4. Test Server from Phone's Browser

**On your phone:**
1. Open a web browser (Chrome, etc.)
2. Navigate to: `http://10.10.0.185:3001/api/auth/login`
3. You should see a JSON error (this means the server is reachable)

**If this doesn't work:**
- Phone and computer are NOT on the same WiFi network
- Firewall is blocking the connection
- IP address is wrong

### 5. Check Windows Firewall

**On your computer:**
1. Open Windows Defender Firewall
2. Click "Allow an app or feature through Windows Firewall"
3. Check if Node.js or your server is allowed
4. If not, add it and allow both Private and Public networks

**Or temporarily disable firewall to test:**
```powershell
# Run as Administrator
netsh advfirewall set allprofiles state off
# Remember to turn it back on after testing!
```

### 6. Verify Same WiFi Network

**Check both devices:**
- Phone: Settings → WiFi → Check network name
- Computer: Network settings → Check WiFi network name
- **They must be the same network!**

### 7. Test Network Connectivity

**On your phone's browser, try these URLs:**
- `http://10.10.0.185:3001` - Should show server response
- `http://10.10.0.185:3001/health` - Should show health status

**If these don't work, the network is the issue, not the code.**

## Quick Fixes

### Option 1: Use Android Emulator (Easier for Development)

If using Android Emulator, change the IP in `api_constants.dart`:
```dart
static const String baseUrl = 'http://10.0.2.2:3001/api';
```
(10.0.2.2 is the special IP that Android emulator uses to reach the host machine)

### Option 2: Use USB Tethering

1. Connect phone via USB
2. Enable USB tethering on phone
3. Use `localhost` or `127.0.0.1` in api_constants.dart

### Option 3: Use ngrok (For Testing)

1. Install ngrok: https://ngrok.com/
2. Run: `ngrok http 3001`
3. Use the ngrok URL in api_constants.dart

## Common Issues

### Issue: "Connection timeout"
**Cause:** Server not running or not reachable
**Solution:** Follow steps 1-4 above

### Issue: "Connection refused"
**Cause:** Server not running
**Solution:** Start the backend server

### Issue: "Network unreachable"
**Cause:** Wrong IP address or different networks
**Solution:** Check IP address and WiFi network

### Issue: Works on computer but not phone
**Cause:** Firewall blocking or different network
**Solution:** Check firewall settings and ensure same WiFi

## Next Steps

1. **First:** Verify backend server is running (Step 1)
2. **Second:** Test from phone browser (Step 4)
3. **Third:** Check firewall (Step 5)
4. **Fourth:** Verify same network (Step 6)

Once the server is reachable from the phone's browser, the mobile app will work!
