# Connecting a ZKTeco fingerprint device (ADMS push)

The backend speaks the ZKTeco **ADMS / PUSH SDK** protocol at `/iclock/*`. The device
sends each punch to the server in real time, so you don't need extra software (ZKTime, BioTime)
or any port-forwarding *to* the device.

## 1. Network requirements
- The device must reach the **backend** (Express, default port `3001`) over HTTP.
- On a LAN: use the server's LAN IP, e.g. `192.168.1.20`, port `3001`.
- Over the internet / behind nginx: forward `/iclock/` to the backend, same as `/api/`:
  ```nginx
  location /iclock/ { proxy_pass http://127.0.0.1:3001; proxy_set_header Host $host; }
  ```
  Most ZKTeco devices only do plain HTTP on port 80/8080. If your public site is HTTPS-only, open
  an HTTP listener that only serves `/iclock/`.

## 2. Device settings
Menu → **Comm.** → **Cloud Server Setting** (on some models this is **ADMS**):

| Field | Value |
|---|---|
| Enable Domain Name | Off (or On, then enter the host name) |
| Server Address | backend IP / host |
| Server Port | `3001` (or `80` when going through nginx) |
| Enable Proxy Server | Off |
| HTTPS | Off |

Also set the device date, time and time zone to Bangladesh time (UTC+6).

## 3. Register the device in the app
Open **Biometric Integration**, then:
1. Add a machine with connection type **ZKTeco ADMS / Cloud push**. **Machine Code = the device
   serial number** (Menu → System Info → Device Info → Serial Number).
2. Or simply let the device connect: unknown serial numbers show up automatically as
   **inactive** machines. Select one, switch it **Active** and save.
3. **Test** shows whether the device has contacted the server in the last 5 minutes.

On the first connection the device uploads its whole stored log. Duplicate punches are ignored.

## 4. Employee mapping
A device user ID (PIN) is mapped to an employee automatically when it equals the employee's
numeric **Employee ID**. For other cases, add a mapping manually under *Employee Mappings*. Punches
from unmapped users stay queued and are processed as soon as a mapping exists (use **Sync** or
**Process Now**).

Punches become attendance immediately: the earliest punch of the day is clock-in and the latest
is clock-out.

## Endpoints (for reference)
| Request | Purpose |
|---|---|
| `GET /iclock/cdata?SN=…&options=all` | handshake, returns upload options |
| `POST /iclock/cdata?SN=…&table=ATTLOG` | attendance lines `PIN\tYYYY-MM-DD HH:MM:SS\tstatus\tverify…` |
| `GET /iclock/getrequest?SN=…` | heartbeat / command poll |
| `POST /iclock/devicecmd?SN=…` | command results |

The `.aspx` variants used by older firmware are also accepted.

## Quick test without a device
```bash
curl "http://SERVER:3001/iclock/cdata?SN=TESTSN&options=all"
printf '1001\t2026-11-02 08:58:12\t0\t1\t0\t0\t0\n' | curl -X POST --data-binary @- "http://SERVER:3001/iclock/cdata?SN=TESTSN&table=ATTLOG"
```

## Env vars
- `ADMS_AUTO_REGISTER` (default `true`): auto-add unknown devices as inactive. Set `false` to ignore them.
- `ADMS_TIMEZONE` (default `6`): time zone offset sent to devices.
