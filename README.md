# 设备维保管理系统

一个功能完整的企业级设备维保管理系统，采用现代化技术栈构建，支持设备台账管理、保养计划制定、故障报修处理等核心业务流程。

## 技术栈

### 前端
- **框架**: React 18
- **构建工具**: Vite
- **语言**: TypeScript
- **UI组件库**: Chakra UI
- **状态管理**: Zustand
- **路由**: React Router v6
- **HTTP客户端**: Axios

### 后端
- **运行时**: Node.js 18
- **框架**: Express
- **语言**: TypeScript
- **ORM**: TypeORM
- **数据库**: PostgreSQL 15
- **认证**: JWT (JSON Web Token)
- **密码加密**: bcryptjs

### 部署
- **容器化**: Docker
- **编排**: Docker Compose
- **前端服务器**: Nginx

## 功能特性

### 1. 用户登录与权限认证
- ✅ 用户名密码登录
- ✅ JWT Token 认证
- ✅ 角色权限管理（管理员/普通用户/技术员）
- ✅ 记住登录状态
- ✅ 密码加密存储

### 2. 设备台账管理
- ✅ 设备信息录入与维护
- ✅ 设备状态跟踪（正常/预警/故障/保养中/已报废）
- ✅ 设备分类管理
- ✅ 设备搜索与筛选
- ✅ 设备详情查看

### 3. 保养计划管理
- ✅ 保养计划制定（日常/周/月/季度/年度）
- ✅ 保养计划执行记录
- ✅ 保养状态跟踪
- ✅ 关联设备信息
- ✅ 保养结果记录

### 4. 故障报修管理
- ✅ 故障报修单提交
- ✅ 报修单派单分配
- ✅ 维修进度跟踪
- ✅ 紧急程度分级
- ✅ 维修费用记录
- ✅ 维修方案归档

### 5. 用户管理（管理员专属）
- ✅ 用户账号创建与管理
- ✅ 角色分配
- ✅ 账号启用/禁用
- ✅ 用户信息编辑

### 6. 系统仪表盘
- ✅ 设备状态统计
- ✅ 保养计划概览
- ✅ 故障报修统计
- ✅ 实时数据展示

## 快速开始

### 环境要求
- Docker 20.10+
- Docker Compose v2+

### 一键启动

1. 克隆项目到本地

2. 在项目根目录执行启动命令：

```bash
docker-compose up --build
```

3. 等待所有服务启动完成后，访问：

```
http://localhost:8088
```

### 默认账号

```
用户名: admin
密码: 123456
```

## 项目结构

```
.
├── docker-compose.yml          # Docker Compose 配置
├── README.md                   # 项目说明文档
├── .gitignore                  # Git 忽略文件
├── backend/                    # 后端服务
│   ├── Dockerfile              # 后端 Docker 镜像配置
│   ├── package.json            # 后端依赖配置
│   ├── tsconfig.json           # TypeScript 配置
│   └── src/
│       ├── index.ts            # 应用入口
│       ├── data-source.ts      # 数据库配置
│       ├── entities/           # 数据库实体
│       │   ├── User.ts         # 用户实体
│       │   ├── Equipment.ts    # 设备实体
│       │   ├── MaintenancePlan.ts  # 保养计划实体
│       │   └── RepairRequest.ts    # 报修单实体
│       ├── middleware/         # 中间件
│       │   └── auth.ts         # 认证中间件
│       └── routes/             # 路由
│           ├── auth.ts         # 认证路由
│           ├── equipment.ts    # 设备管理路由
│           ├── maintenance.ts  # 保养计划路由
│           ├── repair.ts       # 报修管理路由
│           └── users.ts        # 用户管理路由
└── frontend/                   # 前端服务
    ├── Dockerfile              # 前端 Docker 镜像配置
    ├── nginx.conf              # Nginx 配置
    ├── package.json            # 前端依赖配置
    ├── tsconfig.json           # TypeScript 配置
    ├── vite.config.ts          # Vite 配置
    ├── index.html              # HTML 入口
    └── src/
        ├── main.tsx            # React 入口
        ├── App.tsx             # 主应用组件
        ├── store/              # 状态管理
        │   └── authStore.ts    # 认证状态
        ├── services/           # API 服务
        │   └── api.ts          # API 接口封装
        ├── components/         # 通用组件
        │   ├── Layout.tsx      # 布局组件
        │   ├── Sidebar.tsx     # 侧边栏
        │   └── Header.tsx      # 顶部导航
        └── pages/              # 页面组件
            ├── Login.tsx       # 登录页
            ├── Dashboard.tsx   # 首页仪表盘
            ├── Equipment.tsx   # 设备台账页
            ├── Maintenance.tsx # 保养计划页
            ├── Repair.tsx      # 故障报修页
            └── Users.tsx       # 用户管理页
```

## 服务端口说明

| 服务 | 端口 | 说明 |
|------|------|------|
| 前端 (Nginx) | 80 | 系统访问入口 |
| 后端 (Node.js) | 3001 | API 服务 |
| PostgreSQL | 5432 | 数据库 |

## API 接口文档

### 认证接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| POST | `/api/auth/login` | 用户登录 | 公开 |
| GET | `/api/auth/profile` | 获取用户信息 | 已登录 |
| POST | `/api/auth/change-password` | 修改密码 | 已登录 |

### 设备管理接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/equipment` | 获取设备列表 | 已登录 |
| GET | `/api/equipment/:id` | 获取设备详情 | 已登录 |
| POST | `/api/equipment` | 创建设备 | 已登录 |
| PUT | `/api/equipment/:id` | 更新设备 | 已登录 |
| DELETE | `/api/equipment/:id` | 删除设备 | 已登录 |
| GET | `/api/equipment/stats/summary` | 设备统计 | 已登录 |

### 保养计划接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/maintenance` | 获取保养计划列表 | 已登录 |
| GET | `/api/maintenance/:id` | 获取计划详情 | 已登录 |
| POST | `/api/maintenance` | 创建保养计划 | 已登录 |
| PUT | `/api/maintenance/:id` | 更新保养计划 | 已登录 |
| DELETE | `/api/maintenance/:id` | 删除保养计划 | 已登录 |
| POST | `/api/maintenance/:id/execute` | 执行保养 | 已登录 |
| GET | `/api/maintenance/stats/summary` | 保养统计 | 已登录 |

### 故障报修接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/repair` | 获取报修单列表 | 已登录 |
| GET | `/api/repair/:id` | 获取报修单详情 | 已登录 |
| POST | `/api/repair` | 创建报修单 | 已登录 |
| PUT | `/api/repair/:id` | 更新报修单 | 已登录 |
| DELETE | `/api/repair/:id` | 删除报修单 | 已登录 |
| POST | `/api/repair/:id/assign` | 派单 | 已登录 |
| POST | `/api/repair/:id/complete` | 完成维修 | 已登录 |
| GET | `/api/repair/stats/summary` | 报修统计 | 已登录 |

### 用户管理接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/users` | 获取用户列表 | 管理员 |
| GET | `/api/users/:id` | 获取用户详情 | 管理员 |
| POST | `/api/users` | 创建用户 | 管理员 |
| PUT | `/api/users/:id` | 更新用户 | 管理员 |
| DELETE | `/api/users/:id` | 删除用户 | 管理员 |

## 开发说明

### 本地开发（不使用 Docker）

#### 启动后端

```bash
cd backend
npm install
npm run dev
```

#### 启动前端

```bash
cd frontend
npm install
npm run dev
```

### 数据库说明

- 数据库使用 PostgreSQL 15
- 数据库名: `maintenance_db`
- 用户名: `maintenance_user`
- 密码: `maintenance_pass`
- 数据持久化存储在 Docker Volume 中

## 常见问题

### 1. 如何重置数据？

```bash
# 停止服务并删除数据卷
docker-compose down -v

# 重新启动
docker-compose up --build
```

### 2. 如何查看日志？

```bash
# 查看所有服务日志
docker-compose logs

# 查看特定服务日志
docker-compose logs backend
docker-compose logs frontend
docker-compose logs postgres
```

### 3. 服务无法启动？

- 检查端口是否被占用（80, 3001, 5432）
- 确保 Docker 服务正常运行
- 检查磁盘空间是否充足

## 安全建议

1. **生产环境部署前请修改以下配置：**
   - 修改 `docker-compose.yml` 中的数据库密码
   - 修改 JWT_SECRET 环境变量
   - 使用 HTTPS 协议
   - 配置防火墙规则

2. **定期备份数据库**

3. **定期更新系统依赖包**

## 许可证

MIT License

## 联系方式

如有问题或建议，请提交 Issue。
