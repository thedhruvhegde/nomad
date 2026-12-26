import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification, SymbolLayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { CITIES, type City } from '../../core/cities';
import { territory, type Bounds, type LngLat } from '../../core/geo';
import states from '../../data/states.json';
import { color } from '../theme';

const road = (id: string, classes: string[], ink: string, minzoom: number, w: [number, number]): LayerSpecification => ({
  id, type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom,
  filter: ['match', ['get', 'class'], classes, true, false] as FilterSpecification,
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': ink, 'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], minzoom, w[0], 16, w[1]] },
});

/**
 * Black-and-white terrain map. Hillshade is computed on the device from open elevation tiles;
 * roads and water stream from OpenFreeMap. Neither needs a key. State outlines and every city
 * ship inside the app, so the map still works offline.
 */
export const mapStyle: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    states: { type: 'geojson', data: states as unknown as GeoJSON.FeatureCollection },
    dem: { type: 'raster-dem', tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 12 },
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#f3f3f3' } },
    { id: 'land', type: 'fill', source: 'states', paint: { 'fill-color': '#ffffff' } },
    { id: 'wood', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-color': '#000000', 'fill-opacity': 0.035 } },
    { id: 'terrain', type: 'hillshade', source: 'dem', paint: {
      'hillshade-shadow-color': '#1c1c1c', 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': '#6b6b6b', 'hillshade-illumination-direction': 315,
      'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 3, 0.55, 8, 0.8, 12, 0.6, 15, 0.3] } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#d9d9d9' } },
    { id: 'river', type: 'line', source: 'omt', 'source-layer': 'waterway', minzoom: 7, paint: { 'line-color': '#d0d0d0', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.5, 14, 2.5] } },
    { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#e8e8e8' } },
    road('road-minor', ['minor', 'service', 'tertiary'], '#e0e0e0', 11, [0.4, 7]),
    road('road-mid', ['secondary', 'primary'], '#cfcfcf', 7.5, [0.4, 10]),
    road('road-main-edge', ['trunk', 'motorway'], '#ffffff', 5, [1.6, 17]),
    road('road-main', ['trunk', 'motorway'], '#a8a8a8', 4, [0.5, 12]),
    { id: 'state-line', type: 'line', source: 'states', paint: { 'line-color': '#9a9a9a', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 8, 1.2] } },
  ],
};

/** Every US place. Bigger places appear first as you zoom in; collisions drop the rest. */
const TIERS = [[400_000, 2], [120_000, 4.8], [40_000, 6.4], [10_000, 7.8], [2_500, 9], [0, 10]] as const;
const tier = (pop: number) => TIERS.findIndex(([min]) => pop >= min);
export const places: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: CITIES.map((c) => ({ type: 'Feature', properties: { id: c.id, name: c.name, t: tier(c.pop), pop: c.pop }, geometry: { type: 'Point', coordinates: c.at } })),
};
const label = (px: number): SymbolLayerSpecification['layout'] => ({
  'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': px, 'text-offset': [0, 0.6], 'text-anchor': 'top', 'text-max-width': 8, 'text-padding': 4, 'symbol-sort-key': ['-', 0, ['get', 'pop']],
});

export type Mark = 'taken' | 'target' | 'open';
export interface MapCity { city: City; mark: Mark }
export interface MapRoute { path: LngLat[]; kind: 'done' | 'driven' | 'ahead' }
export interface MapProps {
  cities?: MapCity[]; routes?: MapRoute[]; car?: LngLat | null;
  /** Changing `focus` moves the camera; the user can pan freely in between. */
  focus?: { bounds?: Bounds; center?: LngLat; zoom?: number }; moveMs?: number;
  onCity?(id: number): void; interactive?: boolean;
  padding?: { top: number; bottom: number; left: number; right: number };
}
const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });
export const cityData = (cities: MapCity[] = []) => fc(cities.map(({ city, mark }) => ({ type: 'Feature', properties: { id: city.id, name: city.name, mark, pop: city.pop }, geometry: { type: 'Point', coordinates: city.at } })));
export const territoryData = (cities: MapCity[] = []) => fc(cities.filter((c) => c.mark === 'taken').map(({ city }) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [territory(city.at, city.pop)] } })));
export const routeData = (routes: MapRoute[] = []) => fc(routes.filter((r) => r.path.length > 1).map((r) => ({ type: 'Feature', properties: { kind: r.kind }, geometry: { type: 'LineString', coordinates: r.path } })));

const is = (m: Mark): ExpressionSpecification => ['==', ['get', 'mark'], m];
const rounded = { 'line-join': 'round', 'line-cap': 'round' } as const;
export type SourceId = 'places' | 'territory' | 'routes' | 'cities';
/** One definition drives both the native and the web renderer. */
export const overlayLayers: (LayerSpecification & { source: SourceId })[] = [
  ...TIERS.flatMap(([, minzoom], t): (LayerSpecification & { source: SourceId })[] => [
    { id: `place-dot-${t}`, type: 'circle', source: 'places', minzoom, filter: ['==', ['get', 't'], t], paint: { 'circle-radius': t < 2 ? 2.5 : 2, 'circle-color': '#8a8a8a', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } },
  ]),
  // Small places first, so larger ones (later layers) win the label space.
  ...[...TIERS.entries()].reverse().map(([t, [, minzoom]]): LayerSpecification & { source: SourceId } => (
    { id: `place-name-${t}`, type: 'symbol', source: 'places', minzoom, filter: ['==', ['get', 't'], t], layout: label(t < 2 ? 13 : 12), paint: { 'text-color': t < 2 ? '#404040' : '#666666', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } })),
  { id: 'territory', type: 'fill', source: 'territory', paint: { 'fill-color': color.gold, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.38, 13, 0.12] } },
  { id: 'territory-edge', type: 'line', source: 'territory', paint: { 'line-color': '#e09c00', 'line-width': 1.5 } },
  { id: 'route-edge', type: 'line', source: 'routes', layout: rounded, paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 3, 10, 9] } },
  { id: 'route-ahead', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'ahead'], layout: rounded, paint: { 'line-color': '#000000', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.5, 10, 4] } },
  { id: 'route-done', type: 'line', source: 'routes', filter: ['match', ['get', 'kind'], ['done', 'driven'], true, false], layout: rounded, paint: { 'line-color': '#ffcf5c', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.8, 10, 5] } },
  { id: 'city-dot', type: 'circle', source: 'cities', paint: {
    'circle-color': ['case', is('taken'), color.gold, is('target'), '#000000', '#ffffff'],
    'circle-radius': ['case', is('open'), ['interpolate', ['linear'], ['get', 'pop'], 1000, 3, 100000, 5.5], 7],
    'circle-stroke-color': ['case', is('target'), '#ffffff', '#000000'], 'circle-stroke-width': ['case', is('open'), 1.5, 2] } },
  { id: 'city-open-name', type: 'symbol', source: 'cities', filter: is('open'), layout: label(12), paint: { 'text-color': '#000000', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } },
  { id: 'city-name', type: 'symbol', source: 'cities', filter: ['match', ['get', 'mark'], ['taken', 'target'], true, false],
    layout: { ...label(14), 'text-font': ['Noto Sans Bold'], 'text-offset': [0, 0.7] }, paint: { 'text-color': '#000000', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } },
];
/** Web only: natively each source reports its own taps. */
export const tappable = ['city-dot', ...TIERS.map((_, t) => `place-dot-${t}`)];
export const USA: Bounds = [-125, 24, -66, 50];
export const EVEN = { top: 48, bottom: 48, left: 48, right: 48 };
