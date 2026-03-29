# Fix Node.js PATH Issue

If Node.js is installed but `node` and `npm` commands are not recognized, follow these steps:

## Quick Fix: Restart PowerShell

**The most common solution is to simply restart your PowerShell terminal:**

1. **Close your current PowerShell window completely**
2. **Open a new PowerShell window**
3. **Navigate to your project:**
   ```powershell
   cd F:\workflow-spark
   ```
4. **Test if it works:**
   ```powershell
   node --version
   npm --version
   ```

## If Restart Doesn't Work: Add Node.js to PATH Manually

### Step 1: Find Node.js Installation Location

1. Open File Explorer
2. Navigate to one of these locations:
   - `C:\Program Files\nodejs\`
   - `C:\Program Files (x86)\nodejs\`
   - `C:\Users\YourUsername\AppData\Local\Programs\nodejs\`

3. If you find `node.exe` in any of these folders, note the full path

### Step 2: Add to PATH Environment Variable

**Option A: Using PowerShell (Run as Administrator)**

```powershell
# Replace with your actual Node.js path
$nodePath = "C:\Program Files\nodejs"

# Add to System PATH
[Environment]::SetEnvironmentVariable("Path", $env:Path + ";$nodePath", [EnvironmentVariableTarget]::Machine)

# Refresh current session
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
```

**Option B: Using GUI (Easier)**

1. Press `Win + R`
2. Type: `sysdm.cpl` and press Enter
3. Click **"Advanced"** tab
4. Click **"Environment Variables"** button
5. Under **"System variables"**, find and select **"Path"**
6. Click **"Edit"**
7. Click **"New"**
8. Add the Node.js path (e.g., `C:\Program Files\nodejs`)
9. Click **"OK"** on all dialogs
10. **Close and reopen PowerShell**

### Step 3: Verify Installation

```powershell
node --version
npm --version
```

You should see version numbers.

## Alternative: Reinstall Node.js

If you can't find Node.js or the PATH fix doesn't work:

1. **Uninstall Node.js:**
   - Go to Settings → Apps → Apps & features
   - Search for "Node.js"
   - Click Uninstall

2. **Reinstall Node.js:**
   - Download from: https://nodejs.org/
   - Choose **LTS version**
   - During installation, **make sure "Add to PATH" is checked**
   - Complete installation
   - **Restart PowerShell**

## Verify After Fix

Once Node.js is working:

```powershell
# Check versions
node --version
npm --version

# Navigate to project
cd F:\workflow-spark

# Install dependencies
npm install

# Seed database
npm run seed
```

## Still Having Issues?

If Node.js still doesn't work:

1. **Check if Node.js is actually installed:**
   - Open File Explorer
   - Search for `node.exe` in `C:\`
   - Note the location

2. **Check installation:**
   - Go to Settings → Apps
   - Search for "Node.js"
   - If it's listed, note the version

3. **Try using full path:**
   ```powershell
   & "C:\Program Files\nodejs\node.exe" --version
   ```
   (Replace with your actual path)

If you find Node.js but it's not in PATH, use the manual PATH addition steps above.
