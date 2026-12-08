# 患者端 iPhone 局域网测试入口

DEMO-V2-76 / AT-PAT-16，2026-12-08。仅本机合成Demo、同一Wi-Fi测试，不是公网／机构部署。现有电脑入口仍在127.0.0.1:3001，数据库／媒体位置不变。

## 准备和启用（操作者）

1. 确认backend为APP_PROFILE=demo、APP_ENV=local或test、ALLOW_SYNTHETIC_ONLY=true。脚本拒绝其他配置。
2. 读取电脑当前Wi-Fi的RFC1918 IPv4地址。固定官方Caddy 2.11.9镜像并核对RepoDigest；本轮使用`caddy:2.11.9@sha256:4851e54a46b206517c574821bb5cc67f170d2156041e9fbc4c9193b45e84a75b`。
3. 使用`scripts/patient_mobile_gateway.py --ip <LAN_IP> --output <仓库外新目录> --image <固定镜像及digest> --project <现有合成项目> --env-file .env --compose infra/compose.yaml --compose <原本机覆盖配置> --docker <docker路径>`。只准备文件，不启动服务、不安装系统信任、不输出应用密码。runtime目录0700／文件0600，禁止放进仓库或覆盖现有目录。
4. 在原Compose参数后增加`-f <runtime>/compose.mobile.json`，先执行`run --rm --no-deps mobile-gateway caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`。
5. 验证后执行同一配置的`up -d --no-deps backend mobile-gateway`。仅增加精确APP_LOCAL_URL来源及代理，backend需重启读取来源；不迁移、不seed、不重建数据库。原http loopback来源保持。
6. 使用生成的根证书进行严格TLS校验并测试登录／退出、匿名401、错误Origin／缺CSRF为403；HTTP端口只返回准备页和证书，不能访问应用。核对反馈条数不变后交给手机实测。

## 网络与证书边界

- HTTPS端口3443、准备页HTTP端口3442仅绑定明确局域网IP，不绑定0.0.0.0、不使用公网隧道或外部CA。HTTP仅三个随机前缀下固定文件，其他路径404；证书下载不需要登录，但不提供应用或私钥。
- 根证书7天、站点证书2天有效，站点含准确IP SAN、serverAuth、SKI／AKI；配置default_sni处理IP访问不发送SNI的客户端。Caddy管理API关闭，仅h1/h2，不触发外部ACME申请。
- HTTPS代理给返回Cookie补Secure，避免本地Demo原本非Secure的Cookie被发到同主机HTTP准备端口；原HttpOnly／SameSite和CSRF校验保留。不改Origin，不开通通配来源。
- 根私钥留在电脑仓库外，不挂载给代理；只挂载站点证书／站点私钥和公开证书文件。代理只读文件系统、无额外capability，配置／数据用临时内存目录。
- 描述文件只有com.apple.security.root证书载荷，可移除，不含VPN、Wi-Fi、MDM或密码。不自动更改Mac／iPhone系统信任，不导入真实患者数据。

## iPhone步骤

保持同一Wi-Fi和电脑开启。用Safari打开操作者给出的准备链接（或扫码），下载“太极患者端本机测试证书”；在设置→通用→VPN与设备管理中安装，再到设置→通用→关于本机→证书信任设置，开启Taiji Local Test Root完全信任，返回Safari打开HTTPS患者页。用原演示账号／密码登录，完成[真机清单](../testing/PATIENT-MOBILE-UAT.md)。测试结束可移除描述文件。

Apple说明手动安装的证书还需单独启用TLS信任：[官方说明](https://support.apple.com/en-us/102390)。代理配置依据[Caddy TLS](https://caddyserver.com/docs/caddyfile/directives/tls)、[反向代理](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)和[default_sni](https://caddyserver.com/docs/caddyfile/options)。

## 回退／清理

停止mobile-gateway；使用原基础Compose＋原本机覆盖（不含mobile覆盖）执行`up -d --no-deps backend`恢复原APP_LOCAL_URL。不运行down -v，不删除数据库、记录或媒体。生成证书仅为本次短期测试，电脑IP变化或过期时应重新准备入口并验证；不强行使用过期或地址不匹配的证书。系统证书信任由用户自行移除。

## 本轮证据

4项脚本单测通过，涵盖合成门禁／私网IP／仓库外及不覆盖／镜像固定／真实证书与仅证书载荷／私钥权限及不挂载根私钥。Caddy实际validate通过；实际HTTPS校验证书后登录200、匿名401、异源403、缺CSRF403、合法退出204；Cookie全部Secure且HTTP请求不发送它们，HTTP应用／私钥404。电脑原入口200，已存反馈条数启用前后均1。首次发现无SNI证书选择、严格校验缺AKI的问题，均已修正并严格复测，没有关闭验证。iPhone实际结果待用户确认，不把电脑冒烟当成手机验收。
