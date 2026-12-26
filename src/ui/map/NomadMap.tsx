import { Camera, GeoJSONSource, Layer, Map as MapLibre, Marker, type CameraRef, type GeoJSONSourceProps } from '@maplibre/maplibre-react-native';
import { memo, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '../theme';
import { CarPin } from './CarPin';
import { Credit } from './Credit';
import { cityData, EVEN, mapStyle, overlayLayers, places, routeData, territoryData, USA, type MapProps, type SourceId } from './style';

const layers = (id: SourceId) => overlayLayers.filter((l) => l.source === id).map((l) => <Layer key={l.id} {...l} />);
const HIT = { top: 18, right: 18, bottom: 18, left: 18 };

export const NomadMap = memo(function NomadMap({ cities, routes, car, focus, moveMs = 700, onCity, interactive = true, padding = EVEN }: MapProps) {
  const camera = useRef<CameraRef>(null);
  const loaded = useRef(false);
  const press = useRef(onCity);
  press.current = onCity;
  const initial = useRef(focus?.center ? { center: focus.center, zoom: focus.zoom ?? 9, padding } : { bounds: focus?.bounds ?? USA, padding }).current;

  const move = (duration: number) => {
    if (!loaded.current || !camera.current) return;
    if (focus?.center) camera.current.easeTo({ center: focus.center, zoom: focus.zoom, padding, duration, easing: moveMs === 700 ? 'ease' : 'linear' });
    else if (focus?.bounds) camera.current.fitBounds(focus.bounds, { padding, duration, easing: 'ease' });
  };
  useEffect(() => move(moveMs), [JSON.stringify(focus), padding.bottom]);

  // Each source is memoized alone: moving the camel must not re-send 20,000 cities to the native side.
  const tap = useRef<GeoJSONSourceProps['onPress']>((e) => {
    e.stopPropagation();
    const id = e.nativeEvent.features[0]?.properties?.id;
    if (id) press.current?.(Number(id));
  }).current;
  const base = useMemo(() => <GeoJSONSource id="places" data={places} hitbox={HIT} onPress={tap}>{layers('places')}</GeoJSONSource>, []);
  const land = useMemo(() => <GeoJSONSource id="territory" data={territoryData(cities)}>{layers('territory')}</GeoJSONSource>, [cities]);
  const roads = useMemo(() => <GeoJSONSource id="routes" data={routeData(routes)}>{layers('routes')}</GeoJSONSource>, [routes]);
  const dots = useMemo(() => <GeoJSONSource id="cities" data={cityData(cities)} hitbox={HIT} onPress={tap}>{layers('cities')}</GeoJSONSource>, [cities]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: color.canvas }]} pointerEvents={interactive ? 'auto' : 'none'}>
      <MapLibre style={{ flex: 1 }} mapStyle={mapStyle} logo={false} attribution={false} compass={false} touchPitch={false} touchRotate={false}
        dragPan={interactive} touchZoom={interactive} doubleTapZoom={interactive}
        onDidFinishLoadingMap={() => { loaded.current = true; move(0); }}>
        <Camera ref={camera} initialViewState={initial} minZoom={2} maxZoom={15} />
        {base}{land}{roads}{dots}
        {car ? <Marker id="car" lngLat={car} anchor="center"><CarPin /></Marker> : null}
      </MapLibre>
      <Credit bottom={padding.bottom > 100 ? padding.bottom - 20 : 12} />
    </View>
  );
});
