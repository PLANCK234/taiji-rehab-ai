# ADR-0031：局域网手机测试与现有Demo隔离

2026-12-08，DEMO-V2-76，用户明确选择iPhone Safari／同一Wi-Fi并授权推进测试入口。

采用固定官方Caddy镜像，显式私网IP绑定HTTPS代理与仅证书准备页；保留原loopback服务和数据库卷。脚本先验证local/test synthetic Demo，所有证书／运行配置放仓库外，不执行系统信任安装。iPhone由用户手动安装并信任仅含根证书的可移除描述文件，根7天、站点2天有效。根私钥不挂载给代理。

backend仅增加精确APP_LOCAL_URL，原CSRF／角色／对象范围保持；HTTPS代理补Secure防止Cookie发送至HTTP证书准备页，准备页不代理应用。配置default_sni处理IP访问，证书包含SAN／EKU／SKI／AKI，严格校验通过后交由用户实测。不使用公网隧道、不开放Research、不迁移／清库、不上传摄像头画面。停止代理并以原Compose重启backend可回退，原数据保留。

取舍：短期本机CA需要用户安装与移除，手机IP／电脑IP变化或证书过期须重新验证；自动化／电脑端HTTPS冒烟只能证明入口和安全边界，不能替代iPhone摄像头／语音／后台实际验收。见[操作及证据](../operations/PATIENT-MOBILE-GATEWAY.md)。
