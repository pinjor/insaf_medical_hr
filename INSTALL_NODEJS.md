# Installing Node.js on Windows

Node.js is required to run this application. Follow these steps to install it:

## Option 1: Download from Official Website (Recommended)

1. **Visit the Node.js website:**
   - Go to: https://nodejs.org/
   - Download the **LTS (Long Term Support)** version (recommended)
   - Choose the Windows Installer (.msi) for your system (64-bit or 32-bit)

2. **Run the Installer:**
   - Double-click the downloaded `.msi` file
   - Follow the installation wizard
   - **Important:** Make sure to check "Add to PATH" during installation
   - Click "Next" through all steps
   - Click "Install" (you may need administrator privileges)

3. **Verify Installation:**
   - Close and reopen your PowerShell/Command Prompt
   - Run these commands:
     ```powershell
     node --version
     npm --version
     ```
   - You should see version numbers (e.g., `v20.11.0` and `10.2.4`)

## Option 2: Using Chocolatey (If you have it)

If you have Chocolatey package manager installed:

```powershell
choco install nodejs-lts
```

## Option 3: Using Winget (Windows Package Manager)

If you have Windows 10/11 with winget:

```powershell
winget install OpenJS.NodeJS.LTS
```

## After Installation

1. **Close and reopen your terminal** (PowerShell/Command Prompt)
   - This is important so the PATH environment variable is updated

2. **Verify installation:**
   ```powershell
   node --version
   npm --version
   ```

3. **Navigate to your project:**
   ```powershell
   cd F:\workflow-spark
   ```

4. **Install project dependencies:**
   ```powershell
   npm install
   ```

5. **Start the application:**
   ```powershell
   npm run dev:all
   ```

## Troubleshooting

### "node is not recognized" after installation

1. **Restart your terminal** - Close and reopen PowerShell/Command Prompt
2. **Check PATH:**
   - Press `Win + R`, type `sysdm.cpl`, press Enter
   - Go to "Advanced" tab → "Environment Variables"
   - Under "System variables", find "Path"
   - Make sure these are included:
     - `C:\Program Files\nodejs\`
     - `C:\Users\YourUsername\AppData\Roaming\npm` (optional)
   - If not, add them and restart your terminal

3. **Reinstall Node.js** if PATH is still not working

### Version Check

After installation, you should have:
- **Node.js**: v18.0.0 or higher (LTS recommended)
- **npm**: Comes bundled with Node.js (v9.0.0 or higher)

## Next Steps

Once Node.js is installed:

1. **Install project dependencies:**
   ```powershell
   npm install
   ```

2. **Set up PostgreSQL** (if not already done):
   - Install PostgreSQL 14+
   - Create database: `CREATE DATABASE workforce;`

3. **Configure environment:**
   - Copy `.env.example` to `.env`
   - Fill in database credentials

4. **Start the application:**
   ```powershell
   npm run dev:all
   ```

## Quick Reference

- **Node.js Website**: https://nodejs.org/
- **Download LTS**: https://nodejs.org/en/download/
- **Documentation**: https://nodejs.org/en/docs/
