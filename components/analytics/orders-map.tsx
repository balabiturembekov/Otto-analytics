'use client';

import { useMemo } from 'react';
import { DottedMap } from '@/components/ui/dotted-map';
import { Globe2, MapPin, Target } from 'lucide-react';
import { createMap } from 'svg-dotted-map';

const MAP_WIDTH = 900;
const MAP_HEIGHT = 450;
const MAP_SAMPLES = 9000;

const MARKERS = [
  { lat: 52.52, lng: 13.405, size: 2 }, // Berlin
  { lat: 53.5511, lng: 9.9937, size: 1.9 }, // Hamburg
  { lat: 48.1351, lng: 11.582, size: 1.9 }, // Munich
  { lat: 50.9375, lng: 6.9603, size: 1.9 }, // Cologne
  { lat: 51.2277, lng: 6.7735, size: 1.8 }, // Düsseldorf
  { lat: 48.7758, lng: 9.1829, size: 1.8 }, // Stuttgart
  { lat: 50.1109, lng: 8.6821, size: 1.8 }, // Frankfurt
  { lat: 52.3676, lng: 4.9041, size: 1.5 }, // Amsterdam
  { lat: 48.8566, lng: 2.3522, size: 1.5 }, // Paris
  { lat: 51.5074, lng: -0.1278, size: 1.5 }, // London
  { lat: 50.8503, lng: 4.3517, size: 1.5 }, // Brussels
  { lat: 47.3769, lng: 8.5417, size: 1.5 }, // Zurich
  { lat: 48.2082, lng: 16.3738, size: 1.5 }, // Vienna
  { lat: 52.2297, lng: 21.0122, size: 1.5 }, // Warsaw
];

const LABELS = [
  { name: 'Berlin', subtitle: 'Fulfillment Hub', lat: 52.52, lng: 13.405, offset: { x: -18, y: -40 } },
  { name: 'Munich', subtitle: 'Logistics Cluster', lat: 48.1351, lng: 11.582, offset: { x: -10, y: 22 } },
  { name: 'Amsterdam', subtitle: 'EU Cross-dock', lat: 52.3676, lng: 4.9041, offset: { x: 12, y: -28 } },
];

const INSIGHTS = [
  {
    icon: MapPin,
    title: 'Zentraleuropa',
    description: 'Berlin, München und Frankfurt bilden die Grundlage der OTTO-Logistik.',
  },
  {
    icon: Target,
    title: 'Nachbarmärkte',
    description: 'Die Nachfrage wächst aktiv in den Niederlanden, Österreich und Belgien.',
  },
  {
    icon: Globe2,
    title: 'Internationale Versendungen',
    description: 'Versendungen in ganz Europa mit stabilem SLA: 92% innerhalb von <48 Stunden.',
  },
];

const SNAPSHOT = [
  { label: 'DE', value: '68%' },
  { label: 'AT', value: '14%' },
  { label: 'NL', value: '8%' },
  { label: 'Sonstige', value: '10%' },
];

export function OrdersMap() {
  const processedMarkers = useMemo(() => {
    const { addMarkers } = createMap({
      width: MAP_WIDTH,
      height: MAP_HEIGHT,
      mapSamples: MAP_SAMPLES,
    });
    return addMarkers(MARKERS);
  }, []);

  const labelPositions = useMemo(() => {
    const { addMarkers } = createMap({
      width: MAP_WIDTH,
      height: MAP_HEIGHT,
      mapSamples: MAP_SAMPLES,
    });
    const positioned = addMarkers(LABELS.map(({ lat, lng }) => ({ lat, lng })));
    return LABELS.map((label, index) => ({
      ...label,
      ...positioned[index],
    }));
  }, []);

  return (
    <div className="border border-[#1a1a1a] bg-black p-6">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h3 className="text-sm font-medium mb-1 text-white">Bestellgeografie</h3>
          <p className="text-xs text-[#999]">
            Hauptstandorte des OTTO-Marktplatzes in Europa
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white/70">
          Europa
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="relative overflow-hidden rounded-sm bg-[#050505]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.18),rgba(10,10,10,0.6)_55%,rgba(0,0,0,0.95))]" />
          <div className="absolute -left-24 -top-20 h-52 w-52 rounded-full bg-white/8 blur-3xl" />
          <div className="absolute -right-24 bottom-0 h-36 w-36 rounded-full bg-white/6 blur-3xl" />

          <DottedMap
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            mapSamples={MAP_SAMPLES}
            markers={MARKERS}
            markerColor="#ffffff"
            dotRadius={0.32}
            stagger
            className="relative h-full w-full text-[#2a2a2a] drop-shadow-[0_0_20px_rgba(255,255,255,0.12)]"
            style={{ filter: 'drop-shadow(0 0 20px rgba(255,255,255,0.16))' }}
          />

          <div className="pointer-events-none absolute inset-0 border border-white/5" />

          <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/65 px-3 py-1.5 text-[11px] uppercase tracking-[0.24em] text-white/70">
            <Globe2 className="h-3.5 w-3.5 text-white/60" />
            Network
          </div>

          <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 text-xs text-white/70">
            <span className="inline-flex h-2 w-2 items-center justify-center rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.7)]" />
            Hohe Bestelldichte
          </div>

          <div className="pointer-events-none absolute inset-0">
            {processedMarkers.map((marker, index) => {
              const left = (marker.x / MAP_WIDTH) * 100;
              const top = (marker.y / MAP_HEIGHT) * 100;
              return (
                <div
                  key={`${marker.x}-${marker.y}-${index}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${left}%`, top: `${top}%` }}
                >
                  <span className="relative flex h-3 w-3 items-center justify-center">
                    <span className="absolute h-5 w-5 rounded-full bg-white/40 animate-pulse-glow" />
                    <span className="absolute h-3.5 w-3.5 rounded-full bg-white/50 animate-pulse-glow [animation-delay:300ms]" />
                    <span className="relative h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.75)]" />
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pointer-events-none absolute inset-0">
            {labelPositions.map((label) => {
              const left = (label.x / MAP_WIDTH) * 100;
              const top = (label.y / MAP_HEIGHT) * 100;
              return (
                <div
                  key={label.name}
                  className="absolute text-left"
                  style={{
                    left: `calc(${left}% + ${label.offset.x ?? 0}px)`,
                    top: `calc(${top}% + ${label.offset.y ?? 0}px)`,
                  }}
                >
                  <div className="inline-flex flex-col gap-1 rounded-md border border-white/10 bg-black/70 px-3 py-2 text-xs text-white shadow-[0_0_20px_rgba(0,0,0,0.35)]">
                    <span className="text-xs font-semibold tracking-tight uppercase">{label.name}</span>
                    <span className="text-[10px] text-white/60">{label.subtitle}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 text-sm text-[#999]">
          <div>
            <p>
              Die Karte hebt die wichtigsten Städte hervor, von denen aus OTTO die Hauptlogistik bereitstellt.
              An diesen Standorten sind Lager, Partnerstandorte und Hauptkunden konzentriert.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-white/80">
              {SNAPSHOT.map((item) => (
                <div
                  key={item.label}
                  className="rounded-sm border border-white/5 bg-white/[0.02] px-3 py-2"
                >
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/50">{item.label}</p>
                  <p className="mt-1 text-lg font-semibold text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            {INSIGHTS.map(({ icon: Icon, title, description }) => (
              <div key={title} className="flex gap-3 rounded-sm border border-white/5 bg-black px-3 py-3">
                <div className="mt-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{title}</p>
                  <p className="text-xs text-[#999]">{description}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#666]">
            Die Daten basieren auf der Aktivität von OTTO-Partnern und -Kunden. Die Geografie wird
            automatisch beim Laden von Bestellungen aktualisiert und hilft dem Team, SLA und Routen zu planen.
          </p>
        </div>
      </div>
    </div>
  );
}



