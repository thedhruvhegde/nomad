import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { StyleSheet, View } from 'react-native';
import { CarPin } from './CarPin';
import { Credit } from './Credit';
import { cityData, EVEN, mapStyle, overlayLayers, places, routeData, tappable, territoryData, USA, type MapProps } from './style';

export const NomadMap = memo(function NomadMap({ cities, routes, car, focus, moveMs = 700, onCity, interactive = true, padding = EVEN }: MapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const press = useRef(onCity);
  press.current = onCity;
  const data = { territory: useMemo(() => territoryData(cities), [cities]), routes: useMemo(() => routeData(routes), [routes]), cities: useMemo(() => cityData(cities), [cities]) };
  const [pin] = useState(() => document.createElement('div'));
  const marker = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    const sources = Object.fromEntries(Object.entries({ places, ...data }).map(([k, v]) => [k, { type: 'geojson' as const, data: v }]));
    const m = new maplibregl.Map({
      container: el.current!, attributionControl: false, interactive, minZoom: 2, maxZoom: 15, dragRotate: false, pitchWithRotate: false, fadeDuration: 150,
      // Same spec, but the native and web packages each ship their own copy of its types.
      style: { ...mapStyle, sources: { ...mapStyle.sources, ...sources }, layers: [...mapStyle.layers, ...overlayLayers] } as unknown as maplibregl.StyleSpecification,
      ...(focus?.center ? { center: focus.center, zoom: focus.zoom ?? 9 } : { bounds: focus?.bounds ?? USA, fitBoundsOptions: { padding } }),
    });
    m.touchZoomRotate.disableRotation();
    m.on('click', (e) => {
      const r = 16;
      const hits = m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: tappable });
      const best = hits.sort((a, b) => dist(a) - dist(b))[0];
      function dist(f: maplibregl.MapGeoJSONFeature) { const p = m.project((f.geometry as GeoJSON.Point).coordinates as [number, number]); return Math.hypot(p.x - e.point.x, p.y - e.point.y); }
      if (best) press.current?.(Number(best.properties.id));
    });
    m.on('error', () => {}); // offline tiles are expected; outlines and cities still draw
    map.current = m;
    // The container can be laid out after mount; keep the canvas matched to it.
    const watch = new ResizeObserver(() => m.resize());
    watch.observe(el.current!);
    return () => { watch.disconnect(); map.current = null; marker.current = null; m.remove(); };
  }, []);

  for (const k of ['territory', 'routes', 'cities'] as const) {
    useEffect(() => { (map.current?.getSource(k) as maplibregl.GeoJSONSource | undefined)?.setData(data[k]); }, [data[k]]);
  }
  useEffect(() => {
    if (!car) { marker.current?.remove(); marker.current = null; return; }
    if (marker.current) marker.current.setLngLat(car);
    else if (map.current) marker.current = new maplibregl.Marker({ element: pin }).setLngLat(car).addTo(map.current);
  }, [car]);
  useEffect(() => {
    if (focus?.center) map.current?.easeTo({ center: focus.center, zoom: focus.zoom, padding, duration: moveMs, ...(moveMs === 700 ? {} : { easing: (t: number) => t }) });
    else if (focus?.bounds) { map.current?.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); map.current?.fitBounds(focus.bounds, { padding, duration: moveMs }); }
  }, [JSON.stringify(focus), padding.bottom]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <div ref={el} style={{ position: 'absolute', inset: 0, background: '#fff' }} />
      {createPortal(<CarPin />, pin)}
      <Credit bottom={padding.bottom > 100 ? padding.bottom - 20 : 12} />
    </View>
  );
});
