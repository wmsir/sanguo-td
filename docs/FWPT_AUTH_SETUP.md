# 三国前线塔防 · FWPT OneID 2.0 统一通行证配置与热开关手册

本游戏内置标准 **OAuth2 / OIDC + PKCE (`S256`)** 统一通行证客户端，无缝对接 `https://fwpt.cn/auth`（`wmsir/auth` FWPT OneID 2.0），并支持**免改代码、10 秒随时开启或关闭登录注册**。默认配置下 `authEnabled: false`（零打扰纯游客畅玩，零外部网络请求）。

---

## 一、10 秒随时开启 / 关闭登录注册（三种开关）

### 方式 1：GitHub 网页直接编辑 `public/config.json`（推荐 · 30 秒免编译热开关）

在仓库网页直接打开 `public/config.json` 修改 1 行并提交，GitHub Pages 自动同步（前端以 `cache: 'no-store'` 实时读取）：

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
| `authEnabled` | **总开关**：`false` 完全隐藏登录入口（纯游客）；`true` 显示「通行证登录 / 账号中心」 | `false` / `true` |
| `authMode` | `"optional"` 可选登录（支持游客）；`"required"` 进大厅自动弹出登录门禁 | `"optional"` |
| `allowRegister` | 是否在 UI 中提示支持注册新通行证 | `true` |
| `allowGuest` | 当 `authMode` 为 `"required"` 时，是否仍保留「游客继续游玩」按钮 | `true` |
| `authBaseUrl` | FWPT OneID 认证中心根地址（末尾不带 `/`） | `"https://fwpt.cn/auth"` |
| `clientId` | 在 `fwpt.cn` 注册的客户端 ID | `"sanguo-td"` |
| `redirectUri` | 留空 `""` 时自动使用当前页面的 `origin + pathname`（自动兼容 PC `/` 与手机 `/mobile.html`） | `""` |

### 方式 2：浏览器 URL 参数即时调试（零改动 · 立即生效）

无需修改 `public/config.json`，直接在浏览器地址栏追加查询参数即可测试（优先级最高）：

- **开启可选登录**：`https://wmsir.github.io/sanguo-td/?auth=on`（移动端：`mobile.html?auth=on`）
- **开启强制门禁模式**：`https://wmsir.github.io/sanguo-td/?auth=required`
- **强制临时关闭登录**：`https://wmsir.github.io/sanguo-td/?auth=off`
- **指定测试 Client ID**：`?auth=on&auth_client=sanguo-td`

### 方式 3：`fwpt.cn` 服务端总闸（MySQL 一行即时停用）

如需从服务端全局立即停用或重新启用 `sanguo-td` 的登录授权：

```sql
-- 立即停用 sanguo-td 授权
UPDATE auth_client_app SET enabled = 0 WHERE client_id = 'sanguo-td';

-- 重新启用 sanguo-td 授权
UPDATE auth_client_app SET enabled = 1 WHERE client_id = 'sanguo-td';
```

---

## 二、在 `fwpt.cn` 激活 `sanguo-td` 客户端

### 1. MySQL 现成激活 SQL（直接复制到 `fwpt.cn` 数据库执行）

以下 SQL 注册公开 PKCE 客户端 `sanguo-td`，配置三国赤金主题登录页样式，并放行 GitHub Pages（PC + 移动端）、同源 `fwpt.cn` 以及本地开发调试回调地址：

```sql
INSERT INTO auth_client_app (
  client_id,
  client_name,
  client_type,
  redirect_uris,
  post_logout_redirect_uris,
  allowed_scopes,
  template_config,
  enabled,
  created_at,
  updated_at
) VALUES (
  'sanguo-td',
  '三国前线塔防 · Sanguo TD',
  'public',
  JSON_ARRAY(
    'https://wmsir.github.io/sanguo-td/',
    'https://wmsir.github.io/sanguo-td/index.html',
    'https://wmsir.github.io/sanguo-td/mobile.html',
    'https://fwpt.cn/sanguo-td/',
    'https://fwpt.cn/sanguo-td/index.html',
    'https://fwpt.cn/sanguo-td/mobile.html',
    'http://localhost:4173/',
    'http://localhost:4173/mobile.html',
    'http://localhost:5173/',
    'http://localhost:5173/mobile.html',
    'http://127.0.0.1:4173/',
    'http://127.0.0.1:4173/mobile.html'
  ),
  JSON_ARRAY(
    'https://wmsir.github.io/sanguo-td/',
    'https://wmsir.github.io/sanguo-td/mobile.html',
    'https://fwpt.cn/sanguo-td/',
    'https://fwpt.cn/sanguo-td/mobile.html',
    'http://localhost:4173/',
    'http://localhost:5173/'
  ),
  'openid profile offline_access',
  JSON_OBJECT(
    'title', '三国前线塔防 · 通行证',
    'subtitle', '登临中军帅帐 · 同步神兵军库与征战纪录',
    'primaryColor', '#c9972c',
    'accentColor', '#9e2622',
    'bgColor', '#16110d',
    'theme', 'dark'
  ),
  1,
  NOW(),
  NOW()
)
ON DUPLICATE KEY UPDATE
  client_name = VALUES(client_name),
  redirect_uris = VALUES(redirect_uris),
  post_logout_redirect_uris = VALUES(post_logout_redirect_uris),
  allowed_scopes = VALUES(allowed_scopes),
  template_config = VALUES(template_config),
  enabled = 1,
  updated_at = NOW();
```

> **提示**：如您的 `auth_client_app` 表字段名（例如 `grant_types`、`pkce_required`、`status`）略有差异，请先执行 `DESC auth_client_app;` 对照列名微调即可。

### 2. Go 预设客户端代码片段（`wmsir/auth/internal/store/store.go`）

如果希望将 `sanguo-td` 固化到 `wmsir/auth` 的默认种子客户端列表中，可参考以下结构加入预设切片：

```go
{
    ClientID:   "sanguo-td",
    ClientName: "三国前线塔防 · Sanguo TD",
    ClientType: "public", // 纯前端 SPA + PKCE (S256)，无需 client_secret
    RedirectURIs: []string{
        "https://wmsir.github.io/sanguo-td/",
        "https://wmsir.github.io/sanguo-td/index.html",
        "https://wmsir.github.io/sanguo-td/mobile.html",
        "https://fwpt.cn/sanguo-td/",
        "https://fwpt.cn/sanguo-td/index.html",
        "https://fwpt.cn/sanguo-td/mobile.html",
        "http://localhost:4173/",
        "http://localhost:4173/mobile.html",
        "http://localhost:5173/",
        "http://localhost:5173/mobile.html",
    },
    PostLogoutRedirectURIs: []string{
        "https://wmsir.github.io/sanguo-td/",
        "https://wmsir.github.io/sanguo-td/mobile.html",
        "https://fwpt.cn/sanguo-td/",
        "https://fwpt.cn/sanguo-td/mobile.html",
    },
    AllowedScopes: "openid profile offline_access",
    TemplateConfig: map[string]any{
        "title":        "三国前线塔防 · 通行证",
        "subtitle":     "登临中军帅帐 · 同步神兵军库与征战纪录",
        "primaryColor": "#c9972c",
        "accentColor":  "#9e2622",
        "bgColor":      "#16110d",
        "theme":        "dark",
    },
    Enabled: true,
},
```

---

## 三、跨站部署（`wmsir.github.io` 调 `fwpt.cn/auth`）Nginx CORS 放行配置

当游戏部署在 GitHub Pages（`https://wmsir.github.io/sanguo-td/`）调用 `https://fwpt.cn/auth` 的令牌与用户信息接口时，请在 `fwpt.cn` 的 Nginx `server` 块中放行以下 4 个端点（`/auth/token`、`/auth/userinfo`、`/auth/health`、`/auth/clients`）：

```nginx
# 仅放行可信来源（GitHub Pages；如需本地联调可补充 http://localhost:4173）
map $http_origin $sanguo_cors_origin {
    default "";
    "https://wmsir.github.io" "https://wmsir.github.io";
    # 本地联调时可临时取消下一行注释：
    # "~^http://(localhost|127\.0\.0\.1):(4173|5173)$" $http_origin;
}

server {
    listen 443 ssl http2;
    server_name fwpt.cn;

    # 放行 FWPT OneID 2.0 跨站接口
    location ~ ^/auth/(token|userinfo|health|clients)$ {
        if ($request_method = 'OPTIONS') {
            add_header 'Access-Control-Allow-Origin' $sanguo_cors_origin always;
            add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS' always;
            add_header 'Access-Control-Allow-Headers' 'Authorization, Content-Type, Accept' always;
            add_header 'Access-Control-Max-Age' 86400 always;
            add_header 'Vary' 'Origin' always;
            return 204;
        }

        add_header 'Access-Control-Allow-Origin' $sanguo_cors_origin always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS' always;
        add_header 'Access-Control-Allow-Headers' 'Authorization, Content-Type, Accept' always;
        add_header 'Vary' 'Origin' always;

        proxy_pass http://127.0.0.1:8080; # 替换为您的 wmsir/auth 上游地址
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

修改后执行重载：

```bash
nginx -t && systemctl reload nginx
```

> **同源免 CORS 方案**：若您将 `dist/` 静态文件直接托管在 `https://fwpt.cn/sanguo-td/` 下，与 `https://fwpt.cn/auth` 完全同源，无需任何 CORS 配置且登出时自动联动 SSO 退出！

---

## 四、账号隔离存档与备份码说明

- **游客存档键**：`sanguo_frontline_td_save_v1`（与 v1.0–v2.3 历史存档 100% 兼容）。
- **通行证独立存档键**：`sanguo_frontline_td_save_v1_u_<sanitizedSub>`。
- **首次登录无损合并**：当玩家从游客登录 FWPT 通行证时，系统自动对关卡最高星级、国库铜钱/精铁、已拥有 12 件神兵并集、无尽最高波次、试炼最快用时进行**无损并集合并**，绝不覆盖丢失进度；退出账号后自动切回游客槽位。
- **跨设备存档备份码 (`SGTD1:...`)**：在账号中心可一键复制 `SGTD1:` 备份码，在手机/PC 任意另一端粘贴即可无损恢复与合并全部神兵与纪录。
