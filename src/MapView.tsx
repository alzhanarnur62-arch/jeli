import type GeoJSON from 'geojson';
import { useEffect, useRef, useState } from 'react';
import { Map as MLMap, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Measurement } from './data';

setWorkerUrl(workerUrl);
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const ALMATY: [number, number] = [76.92, 43.245];

function toGeo(rows: Measurement[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: rows.filter((r) => r.lat !== null && r.lng !== null).map((r) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng!, r.lat!] },
      properties: { id: r.id, tech: r.tech, down: r.down_mbps },
    })),
  };
}

export default function MapView({ rows, selected, onSelect, failText }: {
  rows: Measurement[]; selected: string | null; onSelect(id: string | null): void; failText: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const live = useRef({ rows, selected, onSelect });
  live.current = { rows, selected, onSelect };
  const [ready, setReady] = useState(false);
  const [fail, setFail] = useState(false);

  useEffect(() => {
    let m: MLMap;
    try {
      m = new MLMap({
        container: box.current!, style: STYLE, center: ALMATY, zoom: 10.6, minZoom: 4, maxZoom: 16,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
        cooperativeGestures: false,
      });
    } catch { setFail(true); return; }
    map.current = m;
    m.touchZoomRotate.disableRotation();
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    m.on('error', () => { if (!m.isStyleLoaded() && !m.getSource('tests')) setFail(true); });
    m.once('style.load', () => {
      setFail(false);
      m.addSource('tests', { type: 'geojson', data: toGeo(live.current.rows) });
      m.addLayer({
        id: 'tests', type: 'circle', source: 'tests',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'down'], 0, 5, 50, 8, 200, 12, 600, 17],
          'circle-color': ['match', ['get', 'tech'], '4G', '#B8540F', '#007D63'],
          'circle-opacity': 0.82, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5,
        },
      });
      m.addLayer({
        id: 'picked', type: 'circle', source: 'tests', filter: ['==', ['get', 'id'], ''],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'down'], 0, 9, 50, 12, 200, 16, 600, 21],
          'circle-opacity': 0, 'circle-stroke-color': '#16181A', 'circle-stroke-width': 2.5,
        },
      });
      m.on('click', (e) => {
        const { x, y } = e.point;
        const f = m.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: ['tests'] })[0];
        live.current.onSelect(f ? String(f.properties.id) : null);
      });
      m.on('mouseenter', 'tests', () => { m.getCanvas().style.cursor = 'pointer'; });
      m.on('mouseleave', 'tests', () => { m.getCanvas().style.cursor = ''; });
      setReady(true);
    });
    return () => { map.current = null; m.remove(); };
  }, []);

  useEffect(() => {
    if (ready) map.current?.getSource<GeoJSONSource>('tests')?.setData(toGeo(rows));
  }, [rows, ready]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    m.setFilter('picked', ['==', ['get', 'id'], selected ?? '']);
    const r = live.current.rows.find((x) => x.id === selected);
    if (r && r.lat !== null && r.lng !== null && !m.getBounds().contains([r.lng, r.lat])) m.easeTo({ center: [r.lng, r.lat], zoom: Math.max(m.getZoom(), 11) });
  }, [selected, ready]);

  return (
    <div className="map">
      <div ref={box} className="map-box" />
      {fail && <p className="map-fail">{failText}</p>}
    </div>
  );
}
