# ZKTeco → Insaf HR bridge (for K50-A and other devices without ADMS)

Runs on a Windows PC in the same network as the fingerprint device. Every minute it reads new
punches from the device (Comm. → PC Connection, TCP 4370) and forwards them to the HR server's
ADMS endpoint, exactly like an ADMS device would. Fingerprints and users on the device are only
read, never changed.

## Install (once)
1. Install **Python 3** from python.org. In the installer tick **Add python.exe to PATH** and,
   under *Customize installation*, **Install Python for all users**.
2. Copy this folder to `C:\zk-bridge` on the PC.
3. Check `config.ini` (device IP, Comm Key, server URL, go-live date).
4. Open **Command Prompt as Administrator**:
   ```
   cd C:\zk-bridge
   python -m pip install pyzk
   python zk_bridge.py --test
   python zk_bridge.py --users
   ```
   `--test` must show `Device OK` and `Server OK`. `--users` writes `device_users.csv` (ID, name).
5. Right-click `install_task.bat` → **Run as administrator**. The bridge now runs every minute,
   also after a reboot and when nobody is logged in.

## Check / troubleshoot
- `bridge.log` shows every run (`sent N punches`, `no new punches`, or `ERROR …`).
- `ZKNetworkError: timed out`: the PC can't reach the device. Run `ping 192.168.1.201`; check the
  cable and that the PC is on 192.168.1.x. If TCP keeps failing, try `force_udp = true`.
- `Unauthenticated`: set `comm_key` to the device's Comm Key (Comm. → PC Connection).
- Clock warning: fix the device date/time (Menu → System → Date/Time).
- Server errors: open `http://84.247.147.198:8083/iclock/getrequest?SN=TEST` in a browser on the PC;
  it should show `OK`.

Remove the scheduled task with `uninstall_task.bat` (as administrator).
`state.json` remembers the last punch sent; deleting it re-sends from `send_from` (harmless,
the server ignores duplicates).
