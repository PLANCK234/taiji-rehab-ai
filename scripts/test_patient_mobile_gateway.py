"""LAN gateway boundaries and real short-lived certificates; no Docker or app data."""
import json
from pathlib import Path
import plistlib
import subprocess
import tempfile
import unittest

import patient_mobile_gateway as gateway

IMAGE = 'caddy:2.11.9@sha256:' + 'a' * 64


class GatewayTests(unittest.TestCase):
    def test_only_private_ipv4(self):
        self.assertEqual(gateway.lan_ip('172.20.10.3'), '172.20.10.3')
        for value in ['127.0.0.1', '0.0.0.0', '169.254.1.2', '8.8.8.8', '::1', '192.168.1.2;echo x']:
            with self.assertRaises(gateway.GatewayError):
                gateway.lan_ip(value)

    def test_demo_gate(self):
        env = {'APP_PROFILE': 'demo', 'APP_ENV': 'local', 'ALLOW_SYNTHETIC_ONLY': 'true'}
        gateway.check_demo({'services': {'backend': {'environment': env}}})
        for replacement in [{'APP_PROFILE': 'research'}, {'APP_ENV': 'production'}, {'ALLOW_SYNTHETIC_ONLY': 'false'}]:
            with self.assertRaises(gateway.GatewayError):
                gateway.check_demo({'services': {'backend': {'environment': env | replacement}}})

    def test_no_keys_in_repo_or_existing_directory(self):
        with self.assertRaises(gateway.GatewayError):
            gateway.destination(gateway.ROOT / 'exports/mobile')
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(gateway.GatewayError):
                gateway.destination(Path(directory))
            with self.assertRaises(gateway.GatewayError):
                gateway.prepare('192.168.1.2', Path(directory) / 'runtime', 'caddy:latest')

    def test_certificates_and_only_certificate_profile_with_restricted_gateway(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'runtime'
            info = gateway.prepare('192.168.1.2', output, IMAGE)
            config = json.loads((output / 'compose.mobile.json').read_text())
            self.assertEqual(config['services']['backend']['environment'], {'APP_LOCAL_URL': 'https://192.168.1.2:3443'})
            service = config['services']['mobile-gateway']
            self.assertTrue(all(p['host_ip'] == '192.168.1.2' for p in service['ports']))
            self.assertNotIn('db', config['services'])
            self.assertTrue(service['read_only'])
            self.assertTrue(all(v['read_only'] for v in service['volumes']))
            self.assertEqual({v['target'] for v in service['volumes']}, {
                '/etc/caddy/Caddyfile', '/tls/server.crt', '/tls/server.key', '/srv/setup',
            })
            self.assertEqual((output / 'tls/root.key').stat().st_mode & 0o777, 0o600)
            self.assertEqual(output.stat().st_mode & 0o777, 0o700)
            profile = plistlib.loads((output / 'public/iphone.mobileconfig').read_bytes())
            self.assertEqual([p['PayloadType'] for p in profile['PayloadContent']], ['com.apple.security.root'])
            self.assertFalse(profile['PayloadRemovalDisallowed'])
            self.assertNotIn(b'PRIVATE KEY', (output / 'public/iphone.mobileconfig').read_bytes())
            self.assertEqual(profile['PayloadContent'][0]['PayloadContent'], (output / 'public/root.cer').read_bytes())
            self.assertEqual({p.name for p in (output / 'public').iterdir()}, {'index.html', 'root.cer', 'iphone.mobileconfig'})
            verified = subprocess.run(['openssl', 'verify', '-CAfile', str(output / 'tls/root.crt'), str(output / 'tls/server.crt')], capture_output=True)
            self.assertEqual(verified.returncode, 0)
            certificate = subprocess.check_output(['openssl', 'x509', '-in', str(output / 'tls/server.crt'), '-text', '-noout'], text=True)
            self.assertIn('IP Address:192.168.1.2', certificate)
            self.assertIn('Authority Key Identifier', certificate)
            caddy = (output / 'Caddyfile').read_text()
            self.assertIn('header_down Set-Cookie "^(.*)$" "${1}; Secure"', caddy)
            self.assertIn('admin off', caddy)
            self.assertIn('default_sni 192.168.1.2', caddy)
            self.assertIn('protocols h1 h2', caddy)
            self.assertNotIn('header_up Origin', caddy)
            self.assertEqual(len(info['root_sha256']), 64)


if __name__ == '__main__':
    unittest.main()
