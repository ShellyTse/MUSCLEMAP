# 💪 MUSCLEMAP
**Evidence-Based Fitness Guide** — 循证健身知识库

## 功能
- 📚 30个动作库，含肌群图解、6维度动作要领、恢复方案
- 🗓 训练日志 + 肌肉恢复进度追踪
- 🧠 训练准备度评分（10维度，含HRV/晨脉）
- 🤖 AI专家 Dr. Alex Chen（基于Claude API）

---

## 🚀 快速开始（本地运行）

### 前置条件
- Node.js 16+ （下载：https://nodejs.org）
- Anthropic API Key （获取：https://console.anthropic.com）

### 步骤

```bash
# 1. 安装依赖（首次需要几分钟）
npm install

# 2. 配置 API Key
# 编辑 .env.local 文件，填入你的 key：
# REACT_APP_ANTHROPIC_API_KEY=sk-ant-xxxxxxxx

# 3. 启动开发服务器
npm start
# 浏览器自动打开 http://localhost:3000
```

---

## ☁️ 部署到 Vercel（推荐，免费）

1. 将项目上传到 GitHub
2. 登录 [vercel.com](https://vercel.com)，点击 "Add New Project"
3. 选择你的 GitHub 仓库，Framework Preset 选 **Create React App**
4. 在 **Environment Variables** 中添加：
   - Key: `REACT_APP_ANTHROPIC_API_KEY`
   - Value: `sk-ant-你的key`
5. 点击 Deploy，几分钟后获得 `xxx.vercel.app` 链接

---

## 📁 项目结构

```
musclemap/
├── public/
│   └── index.html
├── src/
│   ├── index.js        # React 入口
│   └── App.jsx         # 主应用（全部代码）
├── .env.example        # 环境变量示例
├── .env.local          # 本地密钥（不提交 git）
├── .gitignore
└── package.json
```

---

## ⚠️ 安全说明

> **重要**：直接在前端调用 Anthropic API 会暴露 API Key。
> 当前版本适合个人使用/原型阶段。
> 如需公开分享，应搭建后端代理服务器（Node.js/Python）。

---

*Built with React + Anthropic Claude API*
