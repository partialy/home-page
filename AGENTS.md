# 项目记忆

## 当前架构

- 前端使用 React + TypeScript + Vite。
- 后端入口是 `server.ts`，使用 Express 提供 API 和生产环境静态资源服务。
- 后端运行时数据使用 Node.js 内置 `node:sqlite`，数据库文件启动时自动创建到 `data/database.sqlite`。
- 用户头像支持链接和文件上传，上传文件保存到 `uploads/avatars/`，数据库只保存头像访问链接。
- 应用图标上传仍保留前端本地配置逻辑，不属于用户头像存储链路。

## 打包部署

- 使用 `npm run package:app` 一键构建并输出到 `app-out/`。
- 上传 `app-out/` 到服务器后，在该目录执行 `npm install --omit=dev && npm start`，服务器 Node.js 版本需支持 `node:sqlite`。
- 可通过 `.env` 配置 `PORT`、`API_SECRET_KEY`、`PUBLIC_BASE_URL`。

## 开发约束

- 不允许使用脚本批量删除工作区之外的文件/文件夹，删除外部文件/文件夹必须得到用户批准。
- Git 提交、推送等记录操作必须使用中文消息，除非用户指定或者必须用英文。
- 改变项目框架或新增关键功能后，需要同步更新本文档。
- 优先组件化、模块化；提取重复方法，一个方法只做一件事。
- 后端代码保持清晰分层，避免在接口处理里堆叠无关业务。
- 前端尽量复用组件，避免上千行组件继续膨胀。
