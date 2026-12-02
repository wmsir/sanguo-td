# 三国前线塔防 · FWPT OneID 2.0 统一通行证两步一键上线手册

`wmsir/auth` **`v0.2.0`** 已原生内置 **`sanguo-td` 预设客户端** 与 **严格白名单 CORS 中间件**（自动放行 `https://wmsir.github.io`、`https://fwpt.cn`、Tauri 桌面端及本地回环来源，支持 `https://wmsir.github.io/sanguo-td/` 安全登出回跳）。

现在启用通行证登录/注册只需 **两步、零手工 SQL、零改 Nginx**，且可随时在 10 秒内免编译热关闭！

---

## 一、两步一键上线（推荐）

### Step 1：在 `fwpt.cn` 服务器升级 `wmsir/auth` 到 `v0.2.0`（自动注册客户端 + 自带 CORS）

在 `fwpt.cn` 服务器上直接下载 `v0.2.0` 静态 Linux 二进制替换并重启服务即可（启动时自动写入/更新 `sanguo-td` 预设客户端并开启跨站白名单 CORS）：

```bash
# 1. 下载 v0.2.0 二进制与校验文件
curl -fL -o /tmp/fwpt-auth-linux-amd64 \
  https://github.com/wmsir/auth/releases/download/v0.2.0/fwpt-auth-linux-amd64
curl -fL -o /tmp/SHA256SUMS.txt \
  https://github.com/wmsir/auth/releases/download/v0.2.0/SHA256SUMS.txt

# 2. 校验 SHA256
(cd /tmp && sha256sum -c SHA256SUMS.txt)

# 3. 备份旧版、替换并重启（按您的实际安装路径与 systemd 服务名微调）
chmod +x /tmp/fwpt-auth-linux-amd64
sudo cp /usr/local/bin/fwpt-auth /usr/local/bin/fwpt-auth.bak.$(date +%Y%m%d%H%M)
sudo mv /tmp/fwpt-auth-linux-amd64 /usr/local/bin/fwpt-auth
sudo systemctl restart fwpt-auth

# 4. 验收：确认客户端列表包含 sanguo-td 且对 wmsir.github.io 返回 CORS 头
curl -i -H "Origin: https://wmsir.github.io" https://fwpt.cn/auth/health
curl -s https://fwpt.cn/auth/clients | grep sanguo-td
```

> **内置能力**：
> - 自动注册 `client_id = "sanguo-td"`（三国赤金主题，放行 GitHub Pages PC/移动端、`fwpt.cn/sanguo-td/`、`localhost:*/`、`127.0.0.1:*/` 与 `tauri://localhost/`）。
> - 如需追加自定义域名 CORS，仅需设置环境变量 `AUTH_CORS_ORIGINS=https://your-domain.com`（逗号分隔）并重启，无需改动 Nginx。

---

### Step 2：在 GitHub 网页把 `public/config.json` 的 `authEnabled` 改为 `true`

直接打开仓库的 [`public/config.json`](../public/config.json)，将第 2 行改为 `true` 并提交（30 秒内 GitHub Pages 热生效；**随时改回 `false` 即可秒关登录入口**）：

```json
{
  "authEnabled": true,
  "authMode": "optional",
  "allowRegister": true,
  "allowGuest": true,
  "provider": "fwpt-oneid",
  "authBaseUrl": "https://fwpt.cn/auth",
  "clientId": "sanguo-td",
  "scope": "openid profile offline_access",
  "redirectUri": "",
  "postLogoutRedirectUri": ""
}
```

| 字段 | 说明 | 推荐值 |
| --- | --- | --- |
| `authEnabled` | **热总开关**：`false` 完全隐藏登录入口（纯游客、零外部请求）；`true` 显示「通行证登录 / 账号中心」 | `false` / `true` |
| `authMode` | `"optional"` 可选登录（默认推荐，支持游客）；`"required"` 进大厅自动弹出登录门禁 | `"optional"` |
| `allowRegister` | 是否在界面显示支持注册新通行证 | `true` |
| `allowGuest` | 当 `authMode` 为 `"required"` 时，是否仍保留「游客继续游玩」按钮 | `true` |
| `authBaseUrl` | FWPT OneID 认证中心根地址（末尾不带 `/`） | `"https://fwpt.cn/auth"` |
| `clientId` | 在 `fwpt.cn` 注册的客户端 ID | `"sanguo-td"` |
| `redirectUri` | 留空 `""` 自动取当前页面 `origin + pathname`（自动兼容 PC `/` 与手机 `/mobile.html`） | `""` |

---

## 二、10 秒随时开关 / 即时调试方式

除修改 `public/config.json` 外，还支持以下两种零编译开关：

1. **浏览器 URL 参数即时调试（不改线上配置）**：
   - 开启可选登录：`https://wmsir.github.io/sanguo-td/?auth=on`（手机端：`mobile.html?auth=on`）
   - 开启强制门禁：`https://wmsir.github.io/sanguo-td/?auth=required`
   - 临时强制关闭：`https://wmsir.github.io/sanguo-td/?auth=off`
2. **`fwpt.cn` 服务端全局总闸（MySQL 一行即时停用/恢复）**：
   ```sql
   -- 立即全局停用 sanguo-td 登录授权
   UPDATE auth_client_app SET enabled = 0 WHERE client_id = 'sanguo-td';

   -- 恢复启用
   UPDATE auth_client_app SET enabled = 1 WHERE client_id = 'sanguo-td';
   ```

---

## 三、账号隔离存档与 `SGTD1:` 备份码说明

- **游客存档键**：`sanguo_frontline_td_save_v1`（100% 兼容 v1.0–v2.4 全部历史进度）。
- **通行证独立存档键**：`sanguo_frontline_td_save_v1_u_<sanitizedSub>`。
- **首次登录无损合并**：游客登录 FWPT 通行证时，自动对关卡最高星级、国库铜钱/精铁、12 件神兵并集、无尽最高波次、试炼最快用时执行**无损合并**；退出后自动切回游客槽位。
- **跨设备备份码 (`SGTD1:...`)**：在账号中心可一键复制或粘贴恢复完整神兵与战绩。

---

## 附录：备用方案（如暂不升级 `wmsir/auth v0.2.0`，手动 SQL + Nginx 配置）

<details>
<summary>展开查看旧版 v0.1.0 手动注册 SQL 与 Nginx CORS 片段</summary>

### A. 手动注册 `sanguo-td` SQL（仅旧版 `v0.1.0` 需要）

```sql
INSERT INTO auth_client_app (
  client_id, app_name, redirect_uris, allowed_scopes,
  access_ttl_sec, refresh_ttl_sec, template_config, enabled
) VALUES (
  'sanguo-td',
  '烽火三国：阵防奇谋',
  JSON_ARRAY(
    'https://wmsir.github.io/sanguo-td/',
    'https://wmsir.github.io/sanguo-td/index.html',
    'https://wmsir.github.io/sanguo-td/mobile.html',
    'https://fwpt.cn/sanguo-td/',
    'https://fwpt.cn/sanguo-td/index.html',
    'https://fwpt.cn/sanguo-td/mobile.html',
    'https://fwpt.cn/sanguo-td/callback',
    'http://localhost:*/',
    'http://localhost:*/index.html',
    'http://localhost:*/mobile.html',
    'http://127.0.0.1:*/',
    'http://127.0.0.1:*/index.html',
    'http://127.0.0.1:*/mobile.html',
    'tauri://localhost/',
    'http://tauri.localhost/',
    'https://localhost/'
  ),
  JSON_ARRAY('openid', 'profile', 'email', 'offline_access'),
  900,
  2592000,
  JSON_OBJECT(
    'app_name', '烽火三国：阵防奇谋',
    'slogan', '写实2.5D三国塔防 · 全平台账号云端通行',
    'brand_color', '#B91C1C',
    'brand_grad', 'linear-gradient(135deg,#7F1D1D 0%,#B91C1C 52%,#D97706 100%)',
    'icon_key', 'gamepad',
    'auth_methods', JSON_ARRAY('password', 'phone_code', 'email_code'),
    'allow_register', true,
    'footer_links', JSON_ARRAY(
      JSON_OBJECT('label', 'PC网页版', 'href', 'https://wmsir.github.io/sanguo-td/'),
      JSON_OBJECT('label', '手机触屏版', 'href', 'https://wmsir.github.io/sanguo-td/mobile.html')
    )
  ),
  1
)
ON DUPLICATE KEY UPDATE
  app_name = VALUES(app_name),
  redirect_uris = VALUES(redirect_uris),
  allowed_scopes = VALUES(allowed_scopes),
  template_config = VALUES(template_config),
  enabled = 1;
```

### B. 手动 Nginx CORS 放行片段（仅旧版 `v0.1.0` 需要，`v0.2.0` 已内置）

```nginx
map $http_origin $sanguo_cors_origin {
    default "";
    "https://wmsir.github.io" "https://wmsir.github.io";
}

location ~ ^/auth/(token|userinfo|health|clients)$ {
    if ($request_method = 'OPTIONS') {
        add_header 'Access-Control-Allow-Origin' $sanguo_cors_origin always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS' always;
        add_header 'Access-Control-Allow-Headers' 'Authorization, Content-Type' always;
        add_header 'Access-Control-Max-Age' 600 always;
        add_header 'Vary' 'Origin' always;
        return 204;
    }
    add_header 'Access-Control-Allow-Origin' $sanguo_cors_origin always;
    add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS' always;
    add_header 'Access-Control-Allow-Headers' 'Authorization, Content-Type' always;
    add_header 'Vary' 'Origin' always;
    proxy_pass http://127.0.0.1:8092;
}
```

</details>
