"""Prepare an opt-in LAN-only HTTPS gateway for synthetic patient iPhone tests.

Writes private runtime material outside Git; never starts services or installs trust.
"""
from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import plistlib
import re
import secrets
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[1]
PRIVATE_NETWORKS = tuple(ipaddress.ip_network(n) for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))


class GatewayError(ValueError):
    pass


def lan_ip(value: str) -> str:
    try:
        address = ipaddress.ip_address(value)
    except ValueError as error:
        raise GatewayError("Use a private IPv4 Wi-Fi address") from error
    if address.version != 4 or not any(address in n for n in PRIVATE_NETWORKS):
        raise GatewayError("Only RFC1918 private IPv4 addresses are allowed")
    return str(address)


def check_demo(config: dict) -> None:
    env = config.get("services", {}).get("backend", {}).get("environment", {})
    if (env.get("APP_PROFILE") != "demo" or env.get("APP_ENV") not in {"local", "test"}
            or str(env.get("ALLOW_SYNTHETIC_ONLY")).lower() != "true"):
        raise GatewayError("Gateway requires local/test Demo with synthetic-only enabled")


def destination(value: Path, repo: Path = ROOT) -> Path:
    path = value.resolve()
    if path.is_relative_to(repo.resolve()):
        raise GatewayError("Certificates must be stored outside the repository")
    if path.exists():
        raise GatewayError("Use a new private runtime directory; existing files are never overwritten")
    return path


def write_private(path: Path, value: str | bytes) -> None:
    with path.open("xb") as stream:
        os.chmod(path, 0o600)
        stream.write(value.encode() if isinstance(value, str) else value)


def quiet(command: list[str]) -> None:
    result = subprocess.run(command, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    if result.returncode:
        raise GatewayError("Certificate generation failed; private runtime retained for inspection")


def prepare(ip: str, output: Path, image: str, openssl: str = "openssl") -> dict:
    ip = lan_ip(ip)
    if not re.fullmatch(r"caddy:\d+\.\d+\.\d+@sha256:[0-9a-f]{64}", image):
        raise GatewayError("Use a fixed official Caddy version and SHA256 image digest")
    output = destination(output)
    output.mkdir(parents=True, mode=0o700)
    os.chmod(output, 0o700)
    tls = output / "tls"
    public = output / "public"
    tls.mkdir(mode=0o700)
    public.mkdir(mode=0o700)
    token = secrets.token_hex(24)
    origin = f"https://{ip}:3443"
    setup_url = f"http://{ip}:3442/setup/{token}/"
    root_config = """[req]
distinguished_name=dn
x509_extensions=ca
prompt=no
[dn]
CN=Taiji Local Test Root
O=Taiji Synthetic Demo
[ca]
basicConstraints=critical,CA:true,pathlen:0
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
"""
    leaf_config = f"""[req]
distinguished_name=dn
req_extensions=server
prompt=no
[dn]
CN=Taiji Local Patient Test
[server]
subjectAltName=IP:{ip}
[certificate]
basicConstraints=critical,CA:false
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=IP:{ip}
subjectKeyIdentifier=hash
authorityKeyIdentifier=keyid,issuer
"""
    write_private(tls / "root.cnf", root_config)
    write_private(tls / "server.cnf", leaf_config)
    # Private key modes are protected before OpenSSL creates them, even for direct API use.
    old = os.umask(0o077)
    try:
        quiet([openssl, "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "7",
               "-keyout", str(tls / "root.key"), "-out", str(tls / "root.crt"), "-config", str(tls / "root.cnf")])
        quiet([openssl, "req", "-new", "-newkey", "rsa:2048", "-nodes", "-sha256",
               "-keyout", str(tls / "server.key"), "-out", str(tls / "server.csr"), "-config", str(tls / "server.cnf")])
        quiet([openssl, "x509", "-req", "-in", str(tls / "server.csr"), "-CA", str(tls / "root.crt"),
               "-CAkey", str(tls / "root.key"), "-CAcreateserial", "-out", str(tls / "server.crt"),
               "-days", "2", "-sha256", "-extfile", str(tls / "server.cnf"), "-extensions", "certificate"])
        quiet([openssl, "x509", "-in", str(tls / "root.crt"), "-outform", "DER", "-out", str(public / "root.cer")])
    finally:
        os.umask(old)
    certificate = (public / "root.cer").read_bytes()
    fingerprint = hashlib.sha256(certificate).hexdigest()
    profile = {
        "PayloadType": "Configuration", "PayloadVersion": 1, "PayloadUUID": str(uuid.uuid4()),
        "PayloadIdentifier": "org.taiji.synthetic.local-test." + token,
        "PayloadDisplayName": "太极患者端本机测试证书", "PayloadRemovalDisallowed": False,
        "PayloadDescription": "仅用于同一Wi-Fi访问本机测试页面。根证书7天、站点证书2天有效，测试后可移除。",
        "PayloadContent": [{"PayloadType": "com.apple.security.root", "PayloadVersion": 1,
                            "PayloadUUID": str(uuid.uuid4()), "PayloadIdentifier": "org.taiji.synthetic.root." + token,
                            "PayloadDisplayName": "Taiji Local Test Root", "PayloadContent": certificate}],
    }
    write_private(public / "iphone.mobileconfig", plistlib.dumps(profile))
    html = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>太极患者端手机测试准备</title><style>body{{font:18px/1.7 system-ui;margin:24px;max-width:720px;color:#20352d}}a{{display:block;padding:14px;margin:16px 0;background:#eaf3e9;color:#205e48;border-radius:12px;overflow-wrap:anywhere}}code{{overflow-wrap:anywhere}}</style>
<h1>iPhone 测试准备</h1><p>请让手机和电脑保持连接同一 Wi-Fi，电脑保持开启。</p>
<ol><li>下载下方测试证书，按提示允许。</li><li>在设置→通用→VPN与设备管理中安装“太极患者端本机测试证书”。这是只含证书的测试描述文件，不含VPN、Wi-Fi或设备管理配置。</li>
<li>再到设置→通用→关于本机→证书信任设置，开启 Taiji Local Test Root 的完全信任。</li><li>返回 Safari 打开患者测试页，使用你电脑上的演示账号和密码登录。</li></ol>
<a href="iphone.mobileconfig">1. 下载 iPhone 测试证书</a><a href="{origin}/patient">2. 打开患者测试页</a>
<p>测试证书仅为此次本机测试生成，根证书7天、站点证书2天有效；测试后可在设备管理中移除描述文件。</p>
<p>证书 SHA-256：<code>{fingerprint}</code></p><p><a href="https://support.apple.com/en-us/102390">Apple 官方证书信任说明</a></p></html>"""
    write_private(public / "index.html", html)
    caddy = f"""{{
 admin off
 auto_https off
 default_sni {ip}
 servers {{
  protocols h1 h2
 }}
}}
https://{ip}:8443 {{
 tls /tls/server.crt /tls/server.key
 reverse_proxy frontend:3000 {{
  header_down Set-Cookie "^(.*)$" "${{1}}; Secure"
 }}
}}
http://{ip}:8080 {{
 @index {{
  method GET HEAD
  path /setup/{token}/
 }}
 handle @index {{
  root * /srv/setup
  rewrite * /index.html
  header Cache-Control no-store
  file_server
 }}
 @profile {{
  method GET HEAD
  path /setup/{token}/iphone.mobileconfig
 }}
 handle @profile {{
  root * /srv/setup
  rewrite * /iphone.mobileconfig
  header Content-Type application/x-apple-aspen-config
  header Cache-Control no-store
  file_server
 }}
 @certificate {{
  method GET HEAD
  path /setup/{token}/root.cer
 }}
 handle @certificate {{
  root * /srv/setup
  rewrite * /root.cer
  header Content-Type application/x-x509-ca-cert
  header Cache-Control no-store
  file_server
 }}
 handle {{
  respond "Not found" 404
 }}
}}
"""
    write_private(output / "Caddyfile", caddy)
    config = {"services": {
        "backend": {"environment": {"APP_LOCAL_URL": origin}},
        "mobile-gateway": {
            "image": image, "restart": "no", "read_only": True,
            "cap_drop": ["ALL"], "security_opt": ["no-new-privileges:true"],
            "tmpfs": ["/data:mode=0700", "/config:mode=0700"], "networks": ["private"],
            "ports": [{"host_ip": ip, "published": "3443", "target": 8443, "protocol": "tcp"},
                      {"host_ip": ip, "published": "3442", "target": 8080, "protocol": "tcp"}],
            "volumes": [{"type": "bind", "source": str(source), "target": target, "read_only": True,
                         "bind": {"create_host_path": False}} for source, target in
                        [(output / "Caddyfile", "/etc/caddy/Caddyfile"),
                         (tls / "server.crt", "/tls/server.crt"), (tls / "server.key", "/tls/server.key"),
                         (public, "/srv/setup")]],
        },
    }}
    override = output / "compose.mobile.json"
    write_private(override, json.dumps(config, indent=2))
    info = {"origin": origin, "setup_url": setup_url, "root_sha256": fingerprint,
            "compose_override": str(override), "root_certificate": str(tls / "root.crt")}
    write_private(output / "connection.json", json.dumps(info, indent=2))
    return info


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ip", required=True)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--image", required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--env-file", required=True)
    parser.add_argument("--compose", action="append", required=True)
    parser.add_argument("--docker", default="docker")
    args = parser.parse_args()
    command = [args.docker, "compose", "--project-name", args.project, "--env-file", args.env_file]
    for compose in args.compose:
        command.extend(["-f", compose])
    result = subprocess.run(command + ["config", "--format", "json"], capture_output=True, text=True)
    if result.returncode:
        raise GatewayError("Could not validate the existing Compose configuration")
    check_demo(json.loads(result.stdout))
    print(json.dumps(prepare(args.ip, args.output, args.image), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (GatewayError, OSError, json.JSONDecodeError) as error:
        raise SystemExit(str(error)) from error
