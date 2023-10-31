"use client";

import { use, useEffect, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Settings } from "lucide-react";
import { Drawer } from "vaul";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function Map() {
  const mapsindoors = window.mapsindoors;
  const mapboxgl = window.mapboxgl;

  const mapContainerRef = useRef(null);
  const mapboxMapRef = useRef(null);
  const mapsIndoorsRef = useRef(null);
  const tbRef = useRef(null);
  const directionsServiceRef = useRef(null);
  const directionsRendererRef = useRef(null);
  const glRef = useRef(null);
  const canvasRef = useRef(null);

  const [isButtonDisabled, setIsButtonDisabled] = useState(true);
  const [buttonDisabledAnimation, setButtonDisabledAnimation] = useState(false);
  const [withRoutes, setWithRoutes] = useState(false);

  const zoomLevelMap = { far: 21, medium: 22, close: 23 };
  const [zoomLevel, setZoomLevel] = useState("far");

  const highlightMap = { red: "#FF0000", blue: "#0000FF", green: "#00FF00" };
  const [highlight, setHighlight] = useState("red");

  const mapViewOptions = {
    accessToken:
      "pk.eyJ1Ijoic21oZWFyZCIsImEiOiJjbG5hdmxhd3kwNjY3MmxtbGNqY3p1NWhxIn0.jY5n8pAE6DMd7li9oSP8fA",
    element: undefined,
    style: "mapbox://styles/mapbox/navigation-day-v1",
    center: { lat: 30.405049053263483, lng: -97.72107771405788 },
    zoom: 20,
    maxZoom: 24,
    minZoom: 19,
    pitch: 25,
    bearing: 59,
  };

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function calculateBearing(startLat, startLng, endLat, endLng) {
    var startY = Math.cos(endLat) * Math.sin(endLng - startLng);
    var startX =
      Math.cos(startLat) * Math.sin(endLat) -
      Math.sin(startLat) * Math.cos(endLat) * Math.cos(endLng - startLng);
    var bearing = (Math.atan2(startY, startX) * 180) / Math.PI;
    return (bearing + 360) % 360;
  }

  const activateXR = async () => {
    const gl = glRef.current;
    const canvas2 = canvasRef.current;

    const canvas = document.createElement("canvas");
    document.body.appendChild(canvas);

    const scene = new THREE.Scene();

    // The cube will have a different color on each side.
    const materials = [
      new THREE.MeshBasicMaterial({ color: 0xff0000 }),
      new THREE.MeshBasicMaterial({ color: 0x0000ff }),
      new THREE.MeshBasicMaterial({ color: 0x00ff00 }),
      new THREE.MeshBasicMaterial({ color: 0xff00ff }),
      new THREE.MeshBasicMaterial({ color: 0x00ffff }),
      new THREE.MeshBasicMaterial({ color: 0xffff00 }),
    ];

    // Create the cube and add it to the demo scene.
    const cube = new THREE.Mesh(
      new THREE.BoxBufferGeometry(0.2, 0.2, 0.2),
      materials
    );
    cube.position.set(1, 1, 1);
    scene.add(cube);

    // Set up the WebGLRenderer, which handles rendering to the session's base layer.
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      preserveDrawingBuffer: true,
      canvas: canvas,
      context: gl,
    });
    renderer.autoClear = false;

    // The API directly updates the camera matrices.
    // Disable matrix auto updates so three.js doesn't attempt
    // to handle the matrices independently.
    const camera = new THREE.PerspectiveCamera();
    camera.matrixAutoUpdate = false;

    // Initialize a WebXR session using "immersive-ar".
    const session = await navigator.xr.requestSession("immersive-ar", {
      optionalFeatures: [
        "local-floor",
        "bounded-floor",
        "hand-tracking",
        "layers",
      ],
    });
    session.updateRenderState({
      baseLayer: new XRWebGLLayer(session, gl),
    });

    // A 'local' reference space has a native origin that is located
    // near the viewer's position at the time the session was created.
    const referenceSpace = await session.requestReferenceSpace("local");

    // Create a render loop that allows us to draw on the AR view.
    const onXRFrame = (time, frame) => {
      // Queue up the next draw request.
      session.requestAnimationFrame(onXRFrame);

      // Bind the graphics framebuffer to the baseLayer's framebuffer
      gl.bindFramebuffer(
        gl.FRAMEBUFFER,
        session.renderState.baseLayer.framebuffer
      );

      // Retrieve the pose of the device.
      // XRFrame.getViewerPose can return null while the session attempts to establish tracking.
      const pose = frame.getViewerPose(referenceSpace);
      if (pose) {
        // In mobile AR, we only have one view.
        const view = pose.views[0];

        const viewport = session.renderState.baseLayer.getViewport(view);
        renderer.setSize(viewport.width, viewport.height);

        // Use the view's transform matrix and projection matrix to configure the THREE.camera.
        camera.matrix.fromArray(view.transform.matrix);
        camera.projectionMatrix.fromArray(view.projectionMatrix);
        camera.updateMatrixWorld(true);

        // Render the scene with THREE.WebGLRenderer.
        renderer.render(scene, camera);
      }
    };
    session.requestAnimationFrame(onXRFrame);
  };

  const startTour = async () => {
    const mapboxMap = mapboxMapRef.current;
    const mapsIndoors = mapsIndoorsRef.current;
    const directionsService = directionsServiceRef.current;
    const directionsRenderer = directionsRendererRef.current;

    setButtonDisabledAnimation(true);

    mapboxMap.flyTo({
      center: [
        location.properties.anchor.coordinates[0],
        location.properties.anchor.coordinates[1],
      ],
      zoom: zoomLevelMap[zoomLevel],
      duration: 3500,
      pitch: 45,
      bearing: mapboxMap.getBearing() + 90,
    });

    mapsIndoors.overrideDisplayRule(location.id, {
      wallsColor: highlightMap[highlight],
      extrusionColor: highlightMap[highlight],
      polygonVisible: true,
      polygonFillColor: highlightMap[highlight],
      polygonFillOpacity: 0.5,
      polygonStrokeColor: highlightMap[highlight],
      polygonStrokeOpacity: 1,
    });

    const marker = new mapboxgl.Marker({
      color: highlightMap[highlight],
      anchor: "bottom",
      offset: [0, -10],
      pitchAlignment: "viewport",
      rotationAlignment: "viewport",
      scale: 1,
      visible: true,
    })
      .setLngLat([
        location.properties.anchor.coordinates[0],
        location.properties.anchor.coordinates[1],
      ])
      .addTo(mapboxMap);

    toast(location.properties.name, {
      duration: 4000,
      className: "justify-center",
    });

    await delay(4500);

    mapsIndoors.revertDisplayRule(location.id);
    marker.remove();

    mapboxMap.flyTo({
      center: [-97.72107771405788, 30.405049053263483],
      zoom: 20,
      duration: 2000,
      pitch: 25,
      bearing: 59,
    });
    setButtonDisabledAnimation(false);

    directionsService
      .getRoute({
        origin: {
          lat: prevLocation.properties.anchor.coordinates[1],
          lng: prevLocation.properties.anchor.coordinates[0],
          floor: 50,
        },
        destination: {
          lat: location.properties.anchor.coordinates[1],
          lng: location.properties.anchor.coordinates[0],
          floor: 50,
        },
      })
      .then((directionsResult) => {
        directionsRenderer.setOptions({
          strokeColor: highlightMap[highlight],
          strokeWeight: 4,
        });
        directionsRenderer.setRoute(directionsResult);
      });
  };

  useEffect(() => {
    mapViewOptions.element = mapContainerRef.current;

    const mapView = new mapsindoors.mapView.MapboxView(mapViewOptions);
    const mapsIndoors = new mapsindoors.MapsIndoors({
      mapView: mapView,
    });
    const mapboxMap = mapsIndoors.getMap();

    mapsIndoorsRef.current = mapsIndoors;
    mapboxMapRef.current = mapboxMap;

    const externalDirectionsProvider =
      new mapsindoors.directions.MapboxProvider(
        "pk.eyJ1Ijoic21oZWFyZCIsImEiOiJjbG5hdmxhd3kwNjY3MmxtbGNqY3p1NWhxIn0.jY5n8pAE6DMd7li9oSP8fA"
      );
    const directionsService = new mapsindoors.services.DirectionsService(
      externalDirectionsProvider
    );
    const directionsRenderer = new mapsindoors.directions.DirectionsRenderer({
      mapsIndoors: mapsIndoors,
      fitBounds: true,
      fitBoundsPadding: { top: 50, bottom: 50 },
    });

    directionsServiceRef.current = directionsService;
    directionsRendererRef.current = directionsRenderer;

    mapsIndoors.on("ready", () => {
      mapsIndoors.setFloor("50");
    });

    const gl = mapboxMap
      .getCanvas()
      .getContext("webgl", { xrCompatible: true });

    const canvas = mapboxMap.getCanvas();

    glRef.current = gl;
    canvasRef.current = canvas;

    const tb = (window.tb = new Threebox(mapboxMap, gl, {
      defaultLights: true,
    }));

    tbRef.current = tb;

    mapboxMap.on("style.load", () => {
      mapboxMap.addLayer(
        {
          id: "custom-threebox-model",
          type: "custom",
          renderingMode: "3d",
          onAdd: function (mapboxMap, gl) {
            const scale = 0.1;
            const options = {
              obj: "/generic_town_bus.glb",
              type: "glb",
              scale: { x: scale, y: scale, z: scale },
              units: "meters",
              rotation: { x: 90, y: -90, z: 0 },
            };

            tb.loadObj(options, (model) => {
              model.setCoords([-97.72072308220893, 30.40436338517027]);
              model.setRotation({ x: 0, y: 0, z: 0 });
              tb.add(model);
            });
          },

          render: function (gl, matrix) {
            tb.update();
          },
        },
        ""
      );
    });

    // mapboxMap.triggerRepaint();

    const handleClick = (location) => {};

    mapsIndoors.on("click", handleClick);

    return () => {
      mapsIndoors.off("click", handleClick);
    };
  }, []);

  return (
    <>
      <Toaster
        richColors
        position="bottom-center"
        visibleToasts={9}
        toastOptions={{}}
      />

      <Drawer.Root>
        <Drawer.Trigger asChild>
          {/* <Button
            className="absolute z-50 top-5 right-36"
            disabled={buttonDisabledAnimation}
          >
            XR Mode
          </Button> */}
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/40" />
          <Drawer.Content className="bg-zinc-100 flex flex-col rounded-t-[10px] mt-24 fixed bottom-0 left-0 right-0 z-50">
            <div className="p-4 bg-white rounded-t-[10px] flex-1">
              <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-zinc-300 mb-8" />
              <div className="max-w-md mx-auto">
                <Drawer.Title className="font-medium mb-4 text-center">
                  Settings
                </Drawer.Title>

                <div className="flex gap-2 justify-around">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="route-mode">Route Mode</Label>
                    <Switch
                      id="route-mode"
                      checked={withRoutes}
                      onCheckedChange={(checked) => {
                        setWithRoutes(checked);
                      }}
                    />
                  </div>
                </div>

                <div className="flex gap-2 justify-around">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="zoomLevel">Zoom To</Label>
                    <Select
                      value={zoomLevel}
                      onValueChange={(value) => {
                        setZoomLevel(value);
                      }}
                    >
                      <SelectTrigger id="zoomLevel" className="w-[100px]">
                        <SelectValue placeholder="Zoom To" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="far">Far</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="close">Close</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="highlight">Highlight</Label>
                    <Select
                      value={highlight}
                      onValueChange={(value) => {
                        setHighlight(value);
                      }}
                    >
                      <SelectTrigger id="highlight" className="w-[100px]">
                        <SelectValue placeholder="Highlight" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="red">Red</SelectItem>
                        <SelectItem value="green">Green</SelectItem>
                        <SelectItem value="blue">Blue</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      <Button className="absolute z-50 top-5 right-36" onClick={activateXR}>
        XR Mode
      </Button>

      <Button
        className="absolute z-50 top-5 right-5"
        onClick={startTour}
        disabled={isButtonDisabled}
      >
        Call Shuttle
      </Button>
      <div ref={mapContainerRef} className="min-h-screen" />
    </>
  );
}
