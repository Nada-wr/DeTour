import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { FolderOpen, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/useWorkspace";
import { useMediaQuery } from "@/lib/useMediaQuery";
import DocPanel from "@/components/panels/DocPanel";
import LayerPanel from "@/components/panels/LayerPanel";
import ToolDock from "@/components/panels/ToolDock";
import NewRouteChoice from "@/components/panels/NewRouteChoice";
import MapFallback from "@/components/workspace/MapFallback";
import BrandMark from "@/components/workspace/BrandMark";
import LangToggle from "@/components/workspace/LangToggle";
import { routeWaypoints } from "@/lib/mapModel";
import { useLang } from "@/lib/i18n";

const MapCanvas = lazy(() => import("@/components/map/MapCanvas"));

function MobileBtn({ children, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-11 w-11 place-items-center rounded-control border border-ink/10 bg-white/95 text-ink/75 shadow-sm backdrop-blur-xl transition hover:text-ink active:scale-95"
    >
      {children}
    </button>
  );
}

export default function Workspace() {
  const { t } = useLang();
  const ws = useWorkspace();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [mobilePanel, setMobilePanel] = useState(null);
  // Leaflet instance, kept for on-screen hit tests (e.g. worksite picking).
  const mapRef = useRef(null);
  const { mode, draftId, doc, addWaypoint, addShapePoint, addAnnotationAt, setSelectedId, stopTool, finishRoute } =
    ws;
  const undo = ws.undo;
  const redo = ws.redo;

  useEffect(() => {
    const onKey = (event) => {
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (event.key === "Escape") {
        if (mode !== "idle") stopTool();
        else setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, stopTool, setSelectedId, undo, redo]);

  if (!ws.ready) {
    return (
      <div className="h-[100dvh] w-full">
        <MapFallback />
      </div>
    );
  }

  const draftRoute = doc.routes.find((route) => route.id === draftId);
  const draftPoints = draftRoute ? routeWaypoints(draftRoute).length : 0;

  const handleMapClick = ([lat, lng]) => {
    if (mode === "draw") {
      addWaypoint([lat, lng]);
    } else if (mode === "shape") {
      addShapePoint([lat, lng]);
    } else if (mode === "annotate") {
      addAnnotationAt([lat, lng]);
      if (!isDesktop) setMobilePanel("layers");
    } else if (mode === "diversion") {
      // The tap names the worksite the diversion has to avoid; the map instance
      // lets the hit test run in screen pixels against the drawn route.
      if (!ws.routing) ws.pickWorksPoint([lat, lng], mapRef.current);
    } else {
      setSelectedId(null);
    }
  };

  const handleMapDoubleClick = ([lat, lng]) => {
    if (mode === "draw") finishRoute([lat, lng]);
  };

  const panelShell = cn(
    "flex flex-col border border-ink/10 bg-surface/[0.97]",
    "shadow-[0_26px_70px_-30px_rgba(26,31,26,0.45)] backdrop-blur-2xl transition-transform duration-300 ease-out",
  );

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-canvas font-body">
      <div className="absolute inset-0 z-0">
        <Suspense fallback={<MapFallback />}>
          <MapCanvas
            mapRef={mapRef}
            doc={doc}
            mode={mode}
            draftId={draftId}
            routing={ws.routing}
            shapeKind={ws.shapeKind}
            shapePoints={ws.shapePoints}
            pendingWorks={ws.pendingWorks}
            selectedId={ws.selectedId}
            onMapClick={handleMapClick}
            onMapDoubleClick={handleMapDoubleClick}
            onSelect={setSelectedId}
            onMoveShape={ws.updateShape}
            onMoveWaypoint={ws.moveWaypoint}
            onInsertWaypoint={ws.insertWaypoint}
            onRemoveWaypoint={ws.removeWaypoint}
            onMoveRouteLabel={ws.moveRouteLabel}
            onMoveAnnotation={ws.moveAnnotation}
            onViewChange={ws.saveView}
            canUndo={ws.canUndo}
            canRedo={ws.canRedo}
            onUndo={ws.undo}
            onRedo={ws.redo}
          />
        </Suspense>
      </div>

      <div className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_140px_rgba(24,30,24,0.1)]" />

      {!isDesktop && (
        <div className="wl-topbar-safe wl-export-hide pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3">
          <div className="wl-topbar-capsule wl-rise pointer-events-auto flex h-11 items-center gap-2 rounded-control border border-ink/10 bg-white/95 px-3 shadow-sm backdrop-blur-xl">
            <BrandMark className="h-4 w-4 shrink-0 text-brand" />
            <span className="shrink-0 whitespace-nowrap font-display text-body tracking-wide text-ink">
              {t("替代路線繪製工具")}
            </span>
            <span className="h-3 w-px shrink-0 bg-ink/10 max-[430px]:hidden" />
            <span className="min-w-0 max-w-[96px] truncate text-micro text-ink/75 max-[430px]:hidden">
              {doc.name || t("未命名地圖")}
            </span>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <LangToggle className="h-11 border-ink/10 bg-white/95 px-3 text-micro shadow-sm backdrop-blur-xl" />
            <MobileBtn label={t("地圖文件")} onClick={() => setMobilePanel("docs")}>
              <FolderOpen className="h-4 w-4" />
            </MobileBtn>
            <MobileBtn label={t("圖層")} onClick={() => setMobilePanel("layers")}>
              <Layers className="h-4 w-4" />
            </MobileBtn>
          </div>
        </div>
      )}

      {!isDesktop && mobilePanel ? (
        <div
          className="wl-export-hide fixed inset-0 z-30 bg-ink/25 backdrop-blur-[2px]"
          onClick={() => setMobilePanel(null)}
        />
      ) : null}

      <aside
        className={cn(
          panelShell,
          "wl-export-hide",
          isDesktop
            ? "absolute bottom-4 left-4 top-4 z-40 w-[292px] rounded-panel"
            : "wl-drawer-safe fixed inset-y-0 left-0 z-40 w-[88%] max-w-[360px] rounded-r-panel",
          !isDesktop && mobilePanel !== "docs" && "-translate-x-[105%]",
        )}
      >
        <DocPanel
          ws={ws}
          onClose={isDesktop ? undefined : () => setMobilePanel(null)}
        />
      </aside>

      <aside
        className={cn(
          panelShell,
          "wl-export-hide",
          isDesktop
            ? "absolute bottom-4 right-4 top-4 z-40 w-[352px] rounded-panel"
            : "wl-drawer-safe fixed inset-y-0 right-0 z-40 w-[88%] max-w-[360px] rounded-l-panel",
          !isDesktop && mobilePanel !== "layers" && "translate-x-[105%]",
        )}
      >
        <LayerPanel ws={ws} onClose={isDesktop ? undefined : () => setMobilePanel(null)} />
      </aside>

      <NewRouteChoice
        open={ws.newRoutePrompt}
        onManual={ws.startManualRoute}
        onAuto={ws.startAutoRoute}
        onClose={ws.dismissNewRoute}
      />

      <ToolDock
        mode={mode}
        points={draftPoints}
        routing={ws.routing}
        shapeKind={ws.shapeKind}
        shapePoints={ws.shapePoints.length}
        onAddRoute={ws.addRoute}
        onAddAnnotation={ws.startAnnotate}
        onStartShape={ws.startShape}
        onFinishShape={ws.finishShape}
        onFinishRoute={() => finishRoute()}
        onCancel={stopTool}
      />
    </div>
  );
}