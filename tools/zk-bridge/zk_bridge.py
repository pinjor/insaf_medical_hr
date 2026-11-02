"""
ZKTeco -> Insaf HR bridge (for devices without ADMS / Cloud Server firmware).

Runs on a PC in the same LAN as the fingerprint device. It reads punches from the device
over the standard ZK protocol (Comm. -> PC Connection, TCP 4370) and forwards them to the
HR server's ADMS endpoint (/iclock/cdata), exactly as an ADMS-capable device would.
The server then handles registration, employee mapping and attendance.

Usage (from this folder):
  python zk_bridge.py --test       check device + server connectivity, change nothing
  python zk_bridge.py --users      export device users (ID, name) to device_users.csv
  python zk_bridge.py              send new punches once (use with Task Scheduler)
  python zk_bridge.py --loop 60    keep running, send new punches every 60 seconds

Settings are in config.ini next to this file.
"""
import argparse
import configparser
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(HERE, "config.ini")
STATE_PATH = os.path.join(HERE, "state.json")
LOG_PATH = os.path.join(HERE, "bridge.log")
USERS_CSV = os.path.join(HERE, "device_users.csv")
BATCH_SIZE = 500
TIME_FMT = "%Y-%m-%d %H:%M:%S"


def log(msg):
    line = "[{}] {}".format(datetime.now().strftime(TIME_FMT), msg)
    print(line)
    try:
        if os.path.exists(LOG_PATH) and os.path.getsize(LOG_PATH) > 5 * 1024 * 1024:
            os.replace(LOG_PATH, LOG_PATH + ".old")
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except OSError:
        pass


def load_config():
    cfg = configparser.ConfigParser()
    if not cfg.read(CONFIG_PATH, encoding="utf-8"):
        sys.exit("config.ini not found next to zk_bridge.py")
    d = cfg["device"]
    s = cfg["server"]
    return {
        "ip": d.get("ip"),
        "port": d.getint("port", 4370),
        "comm_key": d.getint("comm_key", 0),
        "timeout": d.getint("timeout", 15),
        "force_udp": d.getboolean("force_udp", False),
        "serial": d.get("serial_override", "").strip(),
        "server": s.get("url").rstrip("/"),
        "send_from": s.get("send_from", "").strip(),
    }


def load_state():
    try:
        with open(STATE_PATH, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_state(state):
    tmp = STATE_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2)
    os.replace(tmp, STATE_PATH)


def http(url, data=None, timeout=30):
    req = urllib.request.Request(url, data=data, method="POST" if data is not None else "GET")
    if data is not None:
        req.add_header("Content-Type", "text/plain")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read().decode("utf-8", "replace")


def iclock_url(cfg, path, **params):
    return "{}/iclock/{}?{}".format(cfg["server"], path, urllib.parse.urlencode(params))


def connect(cfg):
    try:
        from zk import ZK
    except ImportError:
        sys.exit("Missing package. Run:  python -m pip install pyzk")
    zk = ZK(
        cfg["ip"],
        port=cfg["port"],
        timeout=cfg["timeout"],
        password=cfg["comm_key"],
        force_udp=cfg["force_udp"],
        ommit_ping=True,
    )
    return zk.connect()


def device_serial(conn, cfg):
    if cfg["serial"]:
        return cfg["serial"]
    sn = (conn.get_serialnumber() or "").strip().strip("\x00")
    if not sn:
        sys.exit("Could not read device serial number; set serial_override in config.ini")
    return sn


def check_clock(conn):
    try:
        dev = conn.get_time()
        drift = abs((datetime.now() - dev).total_seconds())
        if drift > 120:
            log("WARNING: device clock differs from this PC by {:.0f} s (device {}). "
                "Fix the device date/time.".format(drift, dev.strftime(TIME_FMT)))
        return dev
    except Exception as e:  # noqa: BLE001
        log("Could not read device time: {}".format(e))
        return None


def cmd_test(cfg):
    log("Connecting to device {}:{} ...".format(cfg["ip"], cfg["port"]))
    conn = connect(cfg)
    try:
        sn = device_serial(conn, cfg)
        dev_time = check_clock(conn)
        users = conn.get_users()
        logs = conn.get_attendance()
        log("Device OK  serial={}  time={}  users={}  stored punches={}".format(
            sn, dev_time.strftime(TIME_FMT) if dev_time else "?", len(users), len(logs)))
    finally:
        conn.disconnect()
    status, body = http(iclock_url(cfg, "getrequest", SN=sn))
    log("Server OK  HTTP {} '{}'".format(status, body.strip()[:40]))
    log("Test finished. Nothing was sent.")


def cmd_users(cfg):
    conn = connect(cfg)
    try:
        users = conn.get_users()
    finally:
        conn.disconnect()
    users = sorted(users, key=lambda u: (len(str(u.user_id)), str(u.user_id)))
    with open(USERS_CSV, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["device_user_id", "name"])
        for u in users:
            w.writerow([u.user_id, u.name])
    for u in users:
        print("{:>10}  {}".format(u.user_id, u.name))
    log("Exported {} users to {}".format(len(users), USERS_CSV))


def cmd_sync(cfg):
    state = load_state()
    conn = connect(cfg)
    try:
        sn = device_serial(conn, cfg)
        check_clock(conn)
        records = conn.get_attendance()
    finally:
        conn.disconnect()

    # Only forward punches newer than the last one sent (server de-duplicates anyway).
    saved = state.get(sn, {}).get("last_sent")
    last_sent = saved or cfg["send_from"] or "1970-01-01"
    if len(last_sent) == 10:
        last_sent += " 00:00:00"
    lines = []
    newest = last_sent
    for r in records:
        ts = r.timestamp.strftime(TIME_FMT)
        if ts < last_sent or (saved and ts == last_sent):
            continue
        lines.append("{}\t{}\t{}\t{}\t0\t0\t0".format(r.user_id, ts, r.status or 0, r.punch or 0))
        if ts > newest:
            newest = ts

    # Heartbeat so the HR app shows the device as online.
    http(iclock_url(cfg, "getrequest", SN=sn))

    if not lines:
        log("SN={} no new punches (device holds {})".format(sn, len(records)))
        return

    sent = 0
    for i in range(0, len(lines), BATCH_SIZE):
        chunk = lines[i:i + BATCH_SIZE]
        status, body = http(
            iclock_url(cfg, "cdata", SN=sn, table="ATTLOG", Stamp=int(time.time())),
            data="\n".join(chunk).encode("utf-8"),
            timeout=120,
        )
        if status != 200 or not body.startswith("OK"):
            raise RuntimeError("server replied HTTP {} '{}'".format(status, body[:80]))
        sent += len(chunk)

    state.setdefault(sn, {})["last_sent"] = newest
    state[sn]["updated"] = datetime.now().strftime(TIME_FMT)
    save_state(state)
    log("SN={} sent {} punches (newest {})".format(sn, sent, newest))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--test", action="store_true", help="check device and server, send nothing")
    ap.add_argument("--users", action="store_true", help="export device users to device_users.csv")
    ap.add_argument("--loop", type=int, metavar="SECONDS", help="keep running every N seconds")
    args = ap.parse_args()
    cfg = load_config()

    if args.test:
        return cmd_test(cfg)
    if args.users:
        return cmd_users(cfg)
    while True:
        try:
            cmd_sync(cfg)
        except (OSError, urllib.error.URLError, RuntimeError) as e:
            log("ERROR: {}".format(e))
            if not args.loop:
                sys.exit(1)
        except Exception as e:  # noqa: BLE001 - keep the loop alive on device glitches
            log("ERROR: {}: {}".format(type(e).__name__, e))
            if not args.loop:
                sys.exit(1)
        if not args.loop:
            return
        time.sleep(max(15, args.loop))


if __name__ == "__main__":
    main()
