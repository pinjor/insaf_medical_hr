# API Setup Instructions for Mobile App

## ⚠️ IMPORTANT: Configure API Base URL

The mobile app needs to know where your backend server is running. You **MUST** update the base URL before using the app.

### Step 1: Find Your Computer's IP Address

**Windows:**
```bash
ipconfig
```
Look for "IPv4 Address" under your active network adapter (usually WiFi or Ethernet).

**Example output:**
```
Wireless LAN adapter Wi-Fi:
   IPv4 Address. . . . . . . . . . . : 192.168.1.100
```

**macOS/Linux:**
```bash
ifconfig | grep "inet "
```
or
```bash
ip addr show | grep "inet "
```

### Step 2: Update API Base URL

Open `mobile_app/lib/core/constants/api_constants.dart` and update:

```dart
static const String baseUrl = 'http://YOUR_IP_ADDRESS:3001/api';
```

**Examples:**
- For Android Emulator: `http://10.0.2.2:3001/api`
- For iOS Simulator: `http://localhost:3001/api`
- For Physical Device: `http://192.168.1.100:3001/api` (use your actual IP)

### Step 3: Verify Backend is Running

Make sure your backend server is running:
```bash
bun run dev:server
```

The server should be accessible at `http://localhost:3001`

### Step 4: Test Connection

1. Make sure your phone and computer are on the **same WiFi network**
2. Make sure your computer's firewall allows connections on port 3001
3. Try accessing `http://YOUR_IP:3001/api/auth/login` from your phone's browser (should show an error, but confirms connectivity)

### Troubleshooting

**Cannot connect to server:**
- ✅ Check backend is running (`bun run dev:server`)
- ✅ Verify IP address is correct
- ✅ Ensure phone and computer are on same WiFi
- ✅ Check Windows Firewall allows port 3001
- ✅ Try accessing backend URL from phone browser

**Login fails:**
- ✅ Check backend logs for errors
- ✅ Verify credentials are correct
- ✅ Check CORS settings in backend allow your IP

**Connection timeout:**
- ✅ Verify backend is accessible from phone
- ✅ Check network connectivity
- ✅ Try restarting backend server
