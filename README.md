# De tour — 替代路线规划地图（繪路 Wayline 复刻）

香港改道路线规划单页应用，繁中 / 英文双语，地政总署 WGS84 XYZ 底图 + 地名标注双层叠加，PWA 可安装。

## 技术栈

- Vite 6 + React 19（纯 SPA，不含 TanStack Start / Base44 SDK）
- Tailwind CSS 3 + PostCSS
- Leaflet 1.9 + react-leaflet 5
- vite-plugin-pwa（autoUpdate / generateSW）

## 常用命令

```bash
npm install      # 安装依赖
npm run dev      # 本地开发 http://localhost:5173
npm run build    # 生产构建，输出 dist/
npm run preview  # 预览生产构建 http://localhost:4173
```

## 目录结构

```
index.html                 站点外壳（标题、字体、PWA meta）
vite.config.js             Vite + PWA 配置（manifest / workbox）
tailwind.config.js         设计令牌（配色、字体、动效）
public/                    PWA 图标与 favicon
src/main.jsx               入口，挂载 App 与 LangProvider
src/App.jsx                页面壳 + Toaster
src/index.css              基础样式与 Leaflet 覆写
src/components/workspace/  Workspace 布局、品牌标识、语言切换、地图加载态
src/components/map/        MapCanvas、瓦片图层、路线 / 图形 / 注解图层、缩放控件
src/components/panels/     DocPanel、LayerPanel、ToolDock 及各类样式面板
src/lib/i18n.jsx           繁中 / 英文字典与上下文
src/lib/mapModel.js        路线 / 图形 / 注解数据模型、几何与配色
src/lib/useWorkspace.js    工作区状态机（文档、选点、绘图、持久化）
src/lib/routing.js         行车路线规划请求封装
src/lib/geoFiles.js        KML / GeoJSON 导入导出
src/lib/storage.js         本地持久化
src/lib/shapeIcons.js      图形图标与默认样式
```

## 已实现（基线批次）

- 站点名「De tour — 替代路线规划地图」，繁中 / 英文切换（含 `html lang` 与标注图层 tc/en 同步）
- 地政总署底图 `xyz/basemap/WGS84` + 地名标注 `xyz/label/hk/{tc|en}/WGS84` 双层叠加
- 移除 Leaflet 默认 creditation 中的乌克兰国旗与 “Leaflet” 字样，改为「底圖 © 地政總署 GeoInfo Map」
- 路线绘制（点击设起终点）、图形 6 种、文字注解、样式面板、KML / GeoJSON 导入导出、本地自动保存
- PWA：manifest、192/512/maskable 图标、Service Worker 预缓存

## 后续批次

多点途经点 + 双击结束、图形长按拖拽平移、PNG/PDF 导出、重叠路线自适应偏移、P1/P2 优化项。
