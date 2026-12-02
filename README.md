# De tour — 替代路线规划地图（繪路 Wayline 复刻）

香港改道路线规划单页应用，繁中 / 英文双语，地政总署 WGS84 XYZ 底图 + 地名标注双层叠加，另提供 OSM 与 OpenFreeMap 矢量底图切换，PWA 可安装。

## 技术栈

- Vite 6 + React 19（纯 SPA，不含 TanStack Start / Base44 SDK）
- Tailwind CSS 3 + PostCSS
- Leaflet 1.9 + react-leaflet 5
- MapLibre GL 6 + `@maplibre/maplibre-gl-leaflet`（OpenFreeMap 矢量底图）
- OSRM 公共路由服务（行车路线与自动替代路线）
- lucide-react 图标、sonner 提示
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
vercel.json                Vercel 部署配置（Vite 构建、SW 缓存头）
public/                    PWA 图标与 favicon
src/main.jsx               入口，挂载 App 与 LangProvider
src/App.jsx                页面壳 + Toaster
src/index.css              基础样式、Leaflet 覆写、窄屏与隐藏 UI 规则
src/components/workspace/  Workspace 布局、品牌标识、语言切换、地图加载态
src/components/map/        MapCanvas（含滚轮平滑缩放）、栅格 / 矢量瓦片图层、
                           路线 / 图形 / 注解图层、地图控件、长按拖拽 hook
src/components/panels/     DocPanel、LayerPanel、ToolDock 及各类样式面板
src/lib/i18n.jsx           繁中 / 英文字典与上下文
src/lib/mapModel.js        路线 / 图形 / 注解数据模型、几何与配色
src/lib/useWorkspace.js    工作区状态机（文档、选点、绘图、撤销重做、持久化）
src/lib/routing.js         行车路线规划请求封装（OSRM）
src/lib/detour.js          工程位置点选、自动替代路线候选与校验
src/lib/routeOffset.js     重叠路线侧向自适应偏移
src/lib/tiles.js           底图图层清单（地政署矢量 / 影像、OSM、OpenFreeMap）
src/lib/geoFiles.js        KML / GeoJSON 导入导出
src/lib/docSnapshot.js     文档 JSON 快照导出
src/lib/storage.js         本地持久化
src/lib/shapeIcons.js      图形图标与默认样式
src/lib/useMediaQuery.js   视口断点 hook
```

## 已实现

- 站点名「De tour — 替代路线规划地图」，繁中 / 英文切换（含 `html lang` 与标注图层 tc/en 同步）
- 地政总署底图 `xyz/basemap/WGS84` + 地名标注 `xyz/label/hk/{tc|en}/WGS84` 双层叠加
- 移除 Leaflet 默认版权栏中的乌克兰国旗与 “Leaflet” 字样，改为「底圖 © 地政總署 GeoInfo Map」，手机竖屏也贴视口右下角
- 底图切换 5 种：地政署矢量地形圖、地政署影像地圖、OpenStreetMap、OpenFreeMap Positron、OpenFreeMap Bright（矢量底图无需 API Key）
- 路线绘制：逐点累加途经点、双击结束、途经点拖拽；第 1 条为原定路線，其后为替代路線
- 自动替代路线：在原定路線上点选工程位置，自动枚举绕行走廊（近距走廊 → 单点绕行 → 宽距走廊，逐波并行评估，首个通过校验的方案即采用）并校验 60 m 净空、首尾 30 m 一致与里程增加，失败时提示改用手动绘制
- 重叠路线侧向自适应偏移，线条与标签不互相遮挡
- 图形 6 种（圆形 / 矩形 / 点 / 箭头 / 直线 / 折线 + 叉号）、文字注解、样式面板、长按拖拽（Android Chrome 与 iOS Safari 一致）
- 撤销 / 重做、文档新建 / 切换 / 自动保存（localStorage）
- 导出：KML、GeoJSON、文档 JSON 快照；桌面端滚轮分数级平滑缩放
- 隐藏所有选单与 UI 的「眼睛」开关（便于手动截图，版权署名始终保留）
- 窄屏（< 768 px）底部工具坞只显示图标
- PWA：manifest、192/512/maskable 图标、Service Worker 预缓存（地图瓦片不缓存）

## 说明

- 地图图片导出（PNG / PDF）与 html2canvas、jsPDF 依赖已移除；如需出图请用「眼睛」开关隐藏 UI 后手动截图。
- 自动替代路线使用 OSRM 公共实例，受其配额与可用性影响；诊断可在控制台通过 `window.__detourDebug.enable()` / `.last()` 查看。
- `git` 未加入系统 PATH 时，可用 GitHub Desktop 自带 git 提交。

## 后续批次

P1/P2 优化项、路线标签密集时的排布优化。
