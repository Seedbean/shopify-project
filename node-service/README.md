# node-express-service

企业级 Express 服务脚手架示例，包含健康检查接口与统一响应报文封装。

## 目录结构

```
node-service/
├── src/
│   ├── app.js                     # 应用入口
│   ├── config/                    # 配置读取（环境变量等）
│   │   └── index.js
│   ├── constants/                 # 常量定义
│   │   └── responseCode.js        # 统一业务状态码
│   ├── controllers/                # 控制器，处理业务逻辑
│   │   └── health.controller.js
│   ├── middlewares/                # 中间件
│   │   ├── errorHandler.js         # 全局异常 / 404 处理
│   │   └── responseWrapper.js      # 统一响应封装 + traceId
│   ├── routes/                     # 路由层，只做转发不写业务逻辑
│   │   ├── index.js                # 路由聚合入口
│   │   └── health.route.js
│   └── utils/                      # 工具类
│       └── ApiResponse.js          # 响应体构造工具
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

分层说明：
- **routes**：只负责 URL 与 controller 的映射，不写业务逻辑
- **controllers**：接收请求参数，调用 service（后续可扩展 `src/services/`），返回响应
- **middlewares**：跨切面逻辑（响应封装、异常处理、鉴权等）
- **utils**：无状态工具函数/类
- **constants**：响应码等常量集中管理，避免魔法数字散落各处

## 快速开始

```bash
cd node-service
npm install
cp .env.example .env
npm run dev   # 开发模式，需要 nodemon
# 或
npm start     # 生产模式
```

默认监听 `http://localhost:3000`。

## 健康检查接口

```
GET /api/health
```

响应示例：

```json
{
  "code": 0,
  "message": "service is healthy",
  "data": {
    "status": "UP",
    "appName": "node-express-service",
    "env": "development",
    "uptime": 12.345,
    "timestamp": "2026-07-01T08:00:00.000Z"
  },
  "timestamp": 1751356800000,
  "traceId": "b3f1c2a4-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
}
```

## 统一响应报文规范

成功：
```json
{ "code": 0, "message": "success", "data": {}, "timestamp": 169..., "traceId": "..." }
```

失败：
```json
{ "code": 1, "message": "错误描述", "data": null, "timestamp": 169..., "traceId": "..." }
```

在 controller 中使用非常简单，无需手动拼装报文结构：

```javascript
// 成功
res.success(data, '操作成功');

// 失败
res.fail('参数错误', 400, 400); // message, code, httpStatus
```

`traceId` 会自动生成（或透传请求头 `x-trace-id`），并同时写入响应体与响应头，便于日志排查与全链路追踪。

## 扩展建议

- 新增业务模块：在 `src/routes/` 下新建路由文件，在 `src/routes/index.js` 中 `use` 挂载
- 需要数据库访问层时，可新增 `src/services/` 和 `src/models/`（或 `src/dao/`）
- 需要鉴权时，可在 `src/middlewares/` 下新增 `auth.js`，在具体路由上按需引入
