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

## Server mode (no office PC needed) — live since 2026-12-05
With a static public IP at the office, the bridge runs on the HR server and reaches the device
over the internet:

```
Device 192.168.1.201:4370 → office router port forward (TCP/UDP 4370)
  → office static IP → HR server container `zk-bridge` (every 60 s) → http://127.0.0.1:8083/iclock/cdata
```

1. **Device**: Comm. → PC Connection → set a **Comm Key** (never leave it `0` once the port is
   forwarded). Comm. → Ethernet: fixed IP, DHCP off.
2. **Office router**: Forwarding → Virtual Servers: external 4370 → device IP, internal 4370,
   protocol ALL. Check from the server:
   `timeout 5 bash -c '</dev/tcp/<OFFICE_STATIC_IP>/4370' && echo OPEN || echo CLOSED`
3. **Server**: copy `zk_bridge.py` to `/opt/zk-bridge/` and create `/opt/zk-bridge/config.ini`
   (`chmod 600`, it holds the Comm Key; do not commit it):
   ```ini
   [device]
   ip = <OFFICE_STATIC_IP>
   port = 4370
   comm_key = <COMM_KEY>
   timeout = 15
   force_udp = false
   serial_override =

   [server]
   url = http://127.0.0.1:8083
   send_from = <GO_LIVE_DATE YYYY-MM-DD>
   ```
4. Test (sends nothing):
   ```
   docker run --rm --network host -e TZ=Asia/Dhaka -v /usr/share/zoneinfo:/usr/share/zoneinfo:ro \
     -v /opt/zk-bridge:/app -w /app python:3.12-slim sh -c "pip install -q pyzk && python zk_bridge.py --test"
   ```
   Without `TZ=Asia/Dhaka` the clock check falsely reports a ~21600 s (6 h) drift.
5. Run permanently:
   ```
   docker run -d --name zk-bridge --restart unless-stopped --network host \
     -e TZ=Asia/Dhaka -v /usr/share/zoneinfo:/usr/share/zoneinfo:ro \
     -v /opt/zk-bridge:/app -w /app python:3.12-slim \
     sh -c "pip install -q pyzk && python -u zk_bridge.py --loop 60"
   ```
6. Check: `docker logs --tail 5 zk-bridge` shows `sent N punches` / `no new punches`. In the app,
   Biometric Integration lists the device (machine code = serial number) as active.

Add another device in the same office: give it its own fixed IP and Comm Key, forward a different
external port (e.g. 4371 → device:4370), and run a second container with its own folder/config.
